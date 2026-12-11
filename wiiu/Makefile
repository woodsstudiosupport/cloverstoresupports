ifeq ($(strip $(DEVKITPRO)),)
$(error DEVKITPRO is not set)
endif
include $(DEVKITPRO)/wut/share/wut_rules
CXXFLAGS := $(MACHDEP) -O2 -Wall -Wextra -std=c++17 -ffunction-sections -fdata-sections
CXXFLAGS += -Ivendor $(CXXFLAGS_EXTRA) -I$(DEVKITPRO)/wut/include
LDFLAGS += $(MACHDEP) $(RPXSPECS) -Wl,--gc-sections -L$(DEVKITPRO)/wut/lib
PORTLIBS := $(DEVKITPRO)/portlibs/wiiu
CXXFLAGS += -I$(PORTLIBS)/include -I$(DEVKITPRO)/portlibs/ppc/include
LDFLAGS += -L$(PORTLIBS)/lib -L$(DEVKITPRO)/portlibs/ppc/lib -L$(DEVKITPRO)/wut/lib -L$(DEVKITPRO)/wut/lib/whb
LDFLAGS += $(addprefix -L,$(sort $(dir $(shell find $(DEVKITPRO) -type f \( -name libwhb.a -o -name libz.a \) 2>/dev/null))))
LIBS := $(shell PKG_CONFIG_LIBDIR=$(PORTLIBS)/lib/pkgconfig pkg-config --static --libs libcurl) -lbrotlidec -lbrotlicommon -lwut
.PHONY: all clean
all: CloverStore.wuhb
CloverStore.wuhb: CloverStore.rpx ../web/assets/store-icon.png
	wuhbtool $< $@ --name "Clover Store" --short-name "Clover Store" --author "Woods Studio" --icon=../web/assets/store-icon.png --content=content
CloverStore.elf: src/main.cpp $(wildcard src/*.hpp)
	$(CXX) $(CXXFLAGS) $(LDFLAGS) -o $@ src/main.cpp $(LIBS)
CloverStore.rpx: CloverStore.elf
	elf2rpl $< $@
clean:
	rm -f CloverStore.elf CloverStore.rpx CloverStore.wuhb
