#pragma once
#include "network.hpp"
#include <nlohmann/json.hpp>
#include <vector>
namespace m2wup {
struct App {std::string id,name,developer,description,version;bool wiiu=false;};
struct Marketplace {
 std::vector<App> apps;
 std::string error;
 bool refresh(){
  auto meta=fetch("catalogue.json");
  auto registry=fetch("registry.json");
  if(!meta.ok||!registry.ok){error=!meta.ok?meta.error:registry.error;return false;}
  auto m=nlohmann::json::parse(meta.body,nullptr,false);
  auto a=nlohmann::json::parse(registry.body,nullptr,false);
  if(!m.is_object()||!m.contains("schemaVersion")||m["schemaVersion"]!=2||!a.is_array()){error="Invalid catalogue schema";return false;}
  std::vector<App> next;
  auto str=[](const nlohmann::json& j,const char* k){auto i=j.find(k);return i!=j.end()&&i->is_string()?i->get<std::string>():std::string{};};
  for(const auto& j:a){
   if(!j.is_object())continue;
   App app{str(j,"id"),str(j,"name"),str(j,"developer"),str(j,"description"),str(j,"version"),false};
   if(app.id.empty()||app.name.empty())continue;
   auto d=j.find("downloads");
   app.wiiu=d!=j.end()&&d->is_object()&&!str(*d,"wiiu").empty();
   next.push_back(std::move(app));
  }
  apps.swap(next);return true;
 }
};
}
