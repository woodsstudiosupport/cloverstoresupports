#include "renderer.hpp"
#include "preferences.hpp"
#include <whb/proc.h>
#include <future>
#include <chrono>
#include <vpad/input.h>
#include <coreinit/time.h>
#include <coreinit/thread.h>
int main(){
 WHBProcInit();
 m2wup::Renderer renderer;
 if(!renderer.init()){WHBProcShutdown();return 1;}
 m2wup::State state;
 m2wup::loadPreferences(state);
 bool collisionPlayed=false;
 const auto start=OSGetTime();
 bool touched=false;
 m2wup::Marketplace market;
 unsigned cursor=0,settingCursor=0;
 unsigned long long nextRefresh=0;
 std::future<std::pair<bool,m2wup::Marketplace>> pending;
 const bool curlReady=curl_global_init(CURL_GLOBAL_DEFAULT)==CURLE_OK;
 while(WHBProcIsRunning()){
  auto ms=OSTicksToMilliseconds(OSGetTime()-start);
  state.startup(static_cast<unsigned>(ms));
  if(!collisionPlayed&&state.phase==m2wup::Phase::Collision){
   collisionPlayed=true;
   if(state.settings.rumble){const uint8_t pattern[15]={0xff,0xff};VPADControlMotor(VPAD_CHAN_0,pattern,14);}
  }
  if(pending.valid()&&pending.wait_for(std::chrono::seconds(0))==std::future_status::ready){
   auto result=pending.get();
   if(result.first){market=std::move(result.second);if(cursor>=market.apps.size())cursor=0;}
   if(!result.first)market.error=result.second.error;
   state.connection(result.first);nextRefresh=ms+30000;
  }
  if(state.phase==m2wup::Phase::Loading&&!curlReady)state.connection(false);
  if(curlReady&&!pending.valid()&&ms>=nextRefresh&&(state.phase==m2wup::Phase::Loading||state.phase==m2wup::Phase::Online||(state.phase==m2wup::Phase::Offline&&state.settings.retry))){
   pending=std::async(std::launch::async,[]{m2wup::Marketplace m;bool ok=m.refresh();return std::make_pair(ok,std::move(m));});
  }
  VPADStatus pad{};VPADReadError error{};
  if(VPADRead(VPAD_CHAN_0,&pad,1,&error)>0){
   if(state.phase==m2wup::Phase::Online&&(pad.trigger&VPAD_BUTTON_MINUS))state.tab=state.tab=="Settings"?"Discover":"Settings";
   if(state.tab=="Settings"){
    if((pad.trigger&VPAD_BUTTON_DOWN)&&settingCursor+1<m2wup::settingCount)++settingCursor;
    if((pad.trigger&VPAD_BUTTON_UP)&&settingCursor>0)--settingCursor;
    if(pad.trigger&(VPAD_BUTTON_A|VPAD_BUTTON_LEFT|VPAD_BUTTON_RIGHT)){
     m2wup::changeSetting(state,settingCursor,(pad.trigger&VPAD_BUTTON_LEFT)?-1:1);
     m2wup::savePreferences(state);
    }
    if(pad.trigger&VPAD_BUTTON_B)state.tab="Discover";
   }else{
   if((pad.trigger&VPAD_BUTTON_DOWN)&&cursor+1<market.apps.size())++cursor;
   if((pad.trigger&VPAD_BUTTON_UP)&&cursor>0)--cursor;
   if((pad.trigger&VPAD_BUTTON_A)&&cursor<market.apps.size())state.selected=market.apps[cursor].name;
   if(pad.trigger&VPAD_BUTTON_B)state.selected.clear();
   }
   if(pad.trigger&VPAD_BUTTON_PLUS)WHBProcStopRunning();
   if(pad.trigger&VPAD_BUTTON_X){state.dsMode(state.mode!=m2wup::Mode::DS);m2wup::savePreferences(state);}
   if(pad.trigger&VPAD_BUTTON_Y){state.useGamePad();m2wup::savePreferences(state);}
   VPADTouchData point{};
   VPADGetTPCalibratedPointEx(VPAD_CHAN_0,VPAD_TP_854X480,&point,&pad.tpNormal);
   if(point.touched&&!touched&&point.validity==VPAD_VALID&&m2wup::touch(state,point.x,point.y))m2wup::savePreferences(state);
   touched=point.touched;
  }
  renderer.render(state,market,cursor,settingCursor,static_cast<unsigned>(ms));
  OSSleepTicks(OSMillisecondsToTicks(33));
 }
 if(pending.valid())pending.wait();
 if(curlReady)curl_global_cleanup();
 VPADStopMotor(VPAD_CHAN_0);
 renderer.shutdown();WHBProcShutdown();return 0;
}
