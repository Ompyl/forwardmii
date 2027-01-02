# Builds ../loaders/app.dol. Linked high in MEM1, so that the started program can go to its own address.
include $(DEVKITPPC)/wii_rules

CFLAGS  := -std=gnu11 -O2 -Wall -Wextra $(MACHDEP) -I$(LIBOGC_INC)
LDFLAGS := $(MACHDEP) -L$(LIBOGC_LIB) -Wl,--section-start,.init=0x81230000

../loaders/app.dol: build/app.elf
	elf2dol $< $@

build/app.elf: main.c
	@mkdir -p build
	$(CC) $(CFLAGS) main.c $(LDFLAGS) -lwiiuse -lbte -lfat -logc -lm -o $@

clean:
	rm -rf build
.PHONY: clean
