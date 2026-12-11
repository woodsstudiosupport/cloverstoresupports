#pragma once
#include "layout.hpp"
#include "marketplace.hpp"
#include "settings_menu.hpp"
#include <coreinit/screen.h>
#include <coreinit/memdefaultheap.h>
#include <coreinit/cache.h>
namespace m2wup {
class Renderer {
 void* buffers[2]{};
 unsigned sizes[2]{};
 static void text(OSScreenID id,unsigned x,unsigned y,const char* s){OSScreenPutFontEx(id,x,y,s);}
 void draw(const State& s,Screen screen,const Marketplace& market,unsigned cursor,unsigned settingCursor){
 const bool tv=screen==Screen::TV;
 const auto id=tv?SCREEN_TV:SCREEN_DRC;
 const auto v=view(s,screen);
 OSScreenClearBufferEx(id,0x00000000);
 if(s.tab=="Settings"&&s.phase==Phase::Online){
  text(id,2,1,"Clover Store | Settings");
  for(unsigned i=0;i<settingCount;++i){auto line=std::string(i==settingCursor?"> ":"  ")+settingNames[i]+": "+settingValue(s,i);text(id,2,3+i,line.c_str());}
  text(id,2,14,"A / Left / Right: Change");
  text(id,2,16,"B: Back");
 }else switch(v){
 case View::Cinematic:
  if(s.phase==Phase::Wii)text(id,18,8,"Wii");
  else if(s.phase==Phase::Collision)text(id,18,8,"Wii U");
  else if(s.phase==Phase::Studio){text(id,15,8,"Woods Studio");text(id,18,16,"Wii U");}
  else text(id,15,8,"Clover Store");
  break;
 case View::Loading:text(id,15,8,"Clover Store");text(id,10,10,"Connecting to marketplace...");break;
 case View::Branding:text(id,15,8,"Clover Store");text(id,15,16,"Woods Studio");break;
 case View::Offline:text(id,8,8,offlineText);break;
 case View::Choose:text(id,5,7,chooseText);text(id,10,11,switchText);break;
 case View::Standby:text(id,10,8,"Continue on your GamePad");break;
 case View::Details:case View::Upper:text(id,2,2,"Clover Store | Materials 2.0");text(id,2,6,s.selected.empty()?"Choose an application":s.selected.c_str());break;
 case View::Marketplace:case View::Lower:
  OSScreenClearBufferEx(id,0x10151300);
  text(id,2,1,"Clover Store | M2.WUP");
  text(id,2,4,s.tab.c_str());
  for(unsigned i=0;i<6 && cursor+i<market.apps.size();++i){const auto& app=market.apps[cursor+i];auto line=(i==0?"> ":"  ")+app.name+(app.wiiu?" [Wii U]":"");text(id,2,6+i,line.substr(0,42).c_str());}
  text(id,2,15,"Discover Browse Search Library Downloads Settings");
  break;
 }
 DCFlushRange(buffers[tv?0:1],sizes[tv?0:1]);
 OSScreenFlipBuffersEx(id);
 }
public:
 Renderer()=default;
 Renderer(const Renderer&)=delete;
 Renderer& operator=(const Renderer&)=delete;
 bool init(){
 OSScreenInit();
 for(int i=0;i<2;++i){auto id=static_cast<OSScreenID>(i);sizes[i]=OSScreenGetBufferSizeEx(id);buffers[i]=MEMAllocFromDefaultHeapEx(sizes[i],0x100);if(!buffers[i]){shutdown();return false;}OSScreenSetBufferEx(id,buffers[i]);OSScreenEnableEx(id,TRUE);}
 return true;
 }
 void render(const State& s,const Marketplace& market,unsigned cursor){draw(s,Screen::TV,market,cursor,settingCursor);draw(s,Screen::GamePad,market,cursor,settingCursor);}
 void shutdown(){for(int i=0;i<2;++i)if(buffers[i])OSScreenEnableEx(static_cast<OSScreenID>(i),FALSE);OSScreenShutdown();for(auto& b:buffers)if(b){MEMFreeToDefaultHeap(b);b=nullptr;}}
};
}
