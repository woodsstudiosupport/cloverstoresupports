#pragma once
#include "state.hpp"
#include <cstdio>
#include <sys/stat.h>
namespace m2wup {
constexpr const char* settingsDir="sd:/wiiu/apps/CloverStore";
constexpr const char* settingsPath="sd:/wiiu/apps/CloverStore/preferences.ini";
constexpr const char* tempPath="sd:/wiiu/apps/CloverStore/preferences.tmp";
inline void loadPreferences(State& s){
 FILE* f=std::fopen(settingsPath,"r");if(!f)return;
 unsigned mode,cinematic,rumble,sound,retry,remember,animations,volume;
 if(std::fscanf(f,"M2WUP1 %u %u %u %u %u %u %u %u",&mode,&cinematic,&rumble,&sound,&retry,&remember,&animations,&volume)==8&&mode<=2&&volume<=100){
 s.settings={cinematic!=0,rumble!=0,sound!=0,retry!=0,remember!=0,animations!=0,volume};
 if(s.settings.remember)s.mode=static_cast<Mode>(mode);
 }
 std::fclose(f);
}
inline bool savePreferences(const State& s){
 mkdir(settingsDir,0755);
 FILE* f=std::fopen(tempPath,"w");if(!f)return false;
 const auto& a=s.settings;
 bool ok=std::fprintf(f,"M2WUP1 %u %u %u %u %u %u %u %u\n",static_cast<unsigned>(s.mode),unsigned(a.cinematic),unsigned(a.rumble),unsigned(a.sound),unsigned(a.retry),unsigned(a.remember),unsigned(a.animations),a.volume)>0;
 if(std::fclose(f)!=0)ok=false;
 if(ok)ok=std::rename(tempPath,settingsPath)==0;
 if(!ok)std::remove(tempPath);
 return ok;
}
}
