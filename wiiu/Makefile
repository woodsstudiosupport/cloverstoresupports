ifeq ($(strip $(DEVKITPRO)),)
$(error DEVKITPRO is not set)
endif
include $(DEVKITPRO)/wut/share/wut_rules
CXXFLAGS := -O2 -Wall -Wextra -std=c++17 -ffunction-sections -fdata-sections
CXXFLAGS += -I$(DEVKITPRO)/wut/include
LDFLAGS += -Wl,--gc-sections -L$(DEVKITPRO)/wut/lib
LIBS := -lwhb -lwut
.PHONY: all clean
all: CloverStore.rpx
CloverStore.elf: src/main.cpp src/renderer.hpp src/layout.hpp src/state.hpp
	$(CXX) $(CXXFLAGS) $(LDFLAGS) -o $@ src/main.cpp $(LIBS)
CloverStore.rpx: CloverStore.elf
	$(ELF2RPL) $< $@
clean:
	rm -f CloverStore.elf CloverStore.rpx
