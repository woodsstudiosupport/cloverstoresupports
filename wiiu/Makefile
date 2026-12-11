ifeq ($(strip $(DEVKITPRO)),)
$(error DEVKITPRO is not set)
endif
include $(DEVKITPRO)/wut/share/wut_rules
CXXFLAGS := -O2 -Wall -Wextra -std=c++17 -ffunction-sections -fdata-sections
CXXFLAGS += -I$(DEVKITPRO)/wut/include
LDFLAGS += -Wl,--gc-sections -L$(DEVKITPRO)/wut/lib
PORTLIBS := $(DEVKITPRO)/portlibs/wiiu
CXXFLAGS += -I$(PORTLIBS)/include
LDFLAGS += -L$(PORTLIBS)/lib
LIBS := $(shell PKG_CONFIG_LIBDIR=$(PORTLIBS)/lib/pkgconfig pkg-config --static --libs libcurl) -lwhb -lwut
.PHONY: all clean
all: CloverStore.rpx
CloverStore.elf: src/main.cpp $(wildcard src/*.hpp)
	$(CXX) $(CXXFLAGS) $(LDFLAGS) -o $@ src/main.cpp $(LIBS)
CloverStore.rpx: CloverStore.elf
	$(ELF2RPL) $< $@
clean:
	rm -f CloverStore.elf CloverStore.rpx
