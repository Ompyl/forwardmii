// Starts any program from the SD card or a USB drive, with arguments. The website writes path and arguments into "config".
// Linked high in MEM1 (see Makefile), so that the program can go to its own address. Never writes to a drive.
#include <fat.h>
#include <gccore.h>
#include <ogc/lwp_watchdog.h>
#include <ogc/machine/processor.h>
#include <ogc/usbstorage.h>
#include <sdcard/wiisd_io.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <wiiuse/wpad.h>

#define LOW_END 0x80003F00u  // the exception handlers are below
#define HIGH_END 0x81200000u // this program starts a little above
#define MESSAGE_TIME 15
#define USB_TIME 12 // seconds a drive gets to wake up
#define GIVE_UP 45

// path: "apps/name/boot.dol" (SD first, then USB) or with "sd:/" or "usb:/" in front. args: one per line.
volatile const struct { char mark[16], path[128], args[256]; } config __attribute__((aligned(32), used)) = {"FORWARDMII-APP1", "PATH", "ARGS"};

typedef struct { u32 offset[18], address[18], size[18], bss, bssSize, entry, unused[7]; } Dol;
typedef struct { u32 from, to, size, clear; } Part;

static GXRModeObj *mode;
static u32 *xfb;
static u8 *file;
static u32 fileSize, entry;
static Part parts[32];
static int partCount;
static char path[128], full[144], args[256], line[512];
static struct __argv argument;
static volatile bool leave, powerOff, done;
static const char *volatile problem;
static bool found;

extern void __exception_closeall(void);
static void onPower(void) { powerOff = true; }
static void onRemotePower(s32 channel) { (void)channel; powerOff = true; }
static void onReset(u32 irq, void *ctx) { (void)irq; (void)ctx; leave = true; }
static bool refuseWrite(sec_t sector, sec_t count, const void *buffer) { (void)sector; (void)count; (void)buffer; return false; }

static bool add(u32 from, u32 to, u32 size, u32 clear)
{
	to = (to & 0x3FFFFFFF) | 0x80000000;
	if (from > fileSize || size > fileSize - from || to < LOW_END || to >= HIGH_END || size > HIGH_END - to || partCount == 32)
		return false;
	parts[partCount++] = (Part){from, to, size, clear};
	return true;
}

static bool readLayout(void)
{
	partCount = 0;
	if (fileSize < 0x100)
		return false;
	if (!memcmp(file, "\177ELF", 4))
	{
		const u32 *h = (const u32 *)file;
		u32 table = h[7], n = *(const u16 *)(file + 44);
		entry = h[6];
		if (table & 3 || table > fileSize || n > 32 || n * 32 > fileSize - table)
			return false;
		for (u32 i = 0; i < n; i++)
		{
			const u32 *p = (const u32 *)(file + table + 32 * i); // type, offset, vaddr, paddr, filesz, memsz
			if (p[0] == 1 && p[4] && !add(p[1], p[3] ? p[3] : p[2], p[4], 0))
				return false;
		}
	}
	else
	{
		const Dol *d = (const Dol *)file;
		entry = d->entry;
		for (int i = 0; i < 18; i++)
			if (d->size[i] && !add(d->offset[i], d->address[i], d->size[i], 0))
				return false;
	}
	entry = (entry & 0x3FFFFFFF) | 0x80000000;
	for (int i = 0; i < partCount; i++)
		if (entry >= parts[i].to && entry < parts[i].to + parts[i].size)
			return !(entry & 3);
	return false;
}

static void tryDevice(const char *name, const DISC_INTERFACE *driver, int seconds)
{
	DISC_INTERFACE d = *driver;
	d.features &= ~FEATURE_MEDIUM_CANWRITE;
	d.writeSectors = refuseWrite;
	bool mounted = false;
	u64 start = gettime();
	do
	{
		mounted = d.startup() && d.isInserted() && fatMountSimple(name, &d);
		if (!mounted)
			usleep(400 * 1000);
	} while (!mounted && ticks_to_millisecs(gettime() - start) < (u32)seconds * 1000);
	if (!mounted)
		return;
	const char *plain = strstr(path, ":/") ? strstr(path, ":/") + 2 : path;
	snprintf(full, sizeof(full), "%s:/%s", name, plain);
	FILE *f = fopen(full, "rb");
	if (f)
	{
		problem = "The program is damaged or too large:";
		fseek(f, 0, SEEK_END);
		long n = ftell(f);
		fseek(f, 0, SEEK_SET);
		u8 *low = (u8 *)(((u32)SYS_GetArena2Lo() + 31) & ~31), *high = (u8 *)SYS_GetArena2Hi();
		if (n > 0 && n < high - low - 0x10000)
		{
			SYS_SetArena2Lo(low + ((n + 63) & ~31));
			file = low;
			fileSize = n;
			found = fread(file, 1, n, f) == (size_t)n && readLayout();
		}
		fclose(f);
	}
	fatUnmount(name);
	d.shutdown(); // the program opens the drive again
}

static void *load(void *unused)
{
	(void)unused;
	bool usb = !strncmp(path, "usb", 3), sd = !strncmp(path, "sd:", 3);
	if (!usb)
		tryDevice("sd", &__io_wiisd, 1);
	if (!found && !sd && !file)
		tryDevice("usb", &__io_usbstorage, USB_TIME);
	done = true;
	return NULL;
}

static void start(void)
{
	// Arguments: the program's own path first, each ends with a zero
	int n = snprintf(line, sizeof(line), "%s", full) + 1, count = 1;
	for (char *a = strtok(args, "\n"); a; a = strtok(NULL, "\n"), count++)
		n += snprintf(line + n, sizeof(line) - n, "%s", a) + 1;
	argument = (struct __argv){.argvMagic = ARGV_MAGIC, .commandLine = line, .length = n, .argc = count};
	DCFlushRange(line, sizeof(line));

	SYS_ResetSystem(SYS_SHUTDOWN, 0, 0);
	u32 level;
	_CPU_ISR_Disable(level);
	(void)level;
	__exception_closeall();
	memset((void *)0x80001800, 0, 0x1800); // no reload stub of an earlier program
	DCFlushRange((void *)0x80001800, 0x1800);
	for (int i = 0; i < partCount; i++)
	{
		memcpy((void *)parts[i].to, file + parts[i].from, parts[i].size);
		DCFlushRange((void *)parts[i].to, parts[i].size);
		ICInvalidateRange((void *)parts[i].to, parts[i].size);
	}
	if (((u32 *)entry)[1] == ARGV_MAGIC)
	{
		memcpy((u32 *)entry + 2, &argument, sizeof(argument));
		DCFlushRange((u32 *)entry + 2, sizeof(argument));
	}
	((void (*)(void))entry)();
	__builtin_unreachable();
}

static void message(const char *text)
{
	CON_InitEx(mode, 40, 60, mode->fbWidth - 80, mode->xfbHeight - 120);
	printf("\n  %s\n\n  %s\n\n\n  Press any button to return to the Wii Menu.\n", text, strstr(path, ":/") ? path : full[0] ? full : path);
	SYS_Report("FW %s %s\n", text, path);
	VIDEO_SetBlack(FALSE);
	VIDEO_Flush();
	PAD_Init();
	WPAD_Init();
	WPAD_SetPowerButtonCallback(onRemotePower);
	u64 begin = gettime();
	while (!leave && !powerOff && ticks_to_secs(gettime() - begin) < MESSAGE_TIME)
	{
		VIDEO_WaitVSync();
		WPAD_ScanPads();
		PAD_ScanPads();
		for (int k = 0; k < 4; k++) // the press that started the channel does not count
			if ((WPAD_ButtonsDown(k) || (PAD_ButtonsDown(k) & 0x1F7F)) && ticks_to_millisecs(gettime() - begin) > 1000)
				leave = true;
	}
	VIDEO_SetBlack(TRUE);
	VIDEO_Flush();
	VIDEO_WaitVSync();
	WPAD_Shutdown();
}

int main(void)
{
	SYS_SetPowerCallback(onPower);
	SYS_SetResetCallback(onReset);
	for (u32 i = 0; i < sizeof(path) - 1; i++)
		path[i] = config.path[i];
	for (u32 i = 0; i < sizeof(args) - 1; i++)
		args[i] = config.args[i];
	VIDEO_Init();
	mode = VIDEO_GetPreferredMode(NULL);
	xfb = MEM_K0_TO_K1(SYS_AllocateFramebuffer(mode));
	VIDEO_ClearFrameBuffer(mode, xfb, COLOR_BLACK);
	VIDEO_Configure(mode);
	VIDEO_SetNextFramebuffer(xfb);
	VIDEO_SetBlack(TRUE);
	VIDEO_Flush();
	VIDEO_WaitVSync();

	// A thread of its own: if a drive never answers, this one still brings back the Wii Menu
	problem = "File not found on the SD card or USB drive:";
	lwp_t thread = LWP_THREAD_NULL;
	u64 begin = gettime();
	if (LWP_CreateThread(&thread, load, NULL, NULL, 64 * 1024, 64) < 0)
		load(NULL);
	while (!done && !powerOff && !leave && ticks_to_secs(gettime() - begin) < GIVE_UP)
		VIDEO_WaitVSync();
	if (done && found && !powerOff && !leave)
		start();
	if (!powerOff && !leave)
		message(done ? (const char *)problem : "The drive does not answer:");
	SYS_ResetSystem(powerOff ? SYS_POWEROFF : SYS_RETURNTOMENU, 0, 0);
	return 0;
}
