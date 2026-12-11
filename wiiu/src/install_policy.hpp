#pragma once
#include "catalogue.hpp"
namespace m2wup {
constexpr bool safeName(std::string_view name){
 if(name.empty()||name.size()>100||name.front()=='.'||name.back()=='.')return false;
 for(char c:name)if(!((c>='a'&&c<='z')||(c>='A'&&c<='Z')||(c>='0'&&c<='9')||c=='_'||c=='-'||c=='.'))return false;
 return name.find("..")==std::string_view::npos;
}
constexpr bool allowedPackage(std::string_view name){
 if(!safeName(name))return false;
 auto dot=name.rfind('.');if(dot==std::string_view::npos)return false;
 auto ext=name.substr(dot);
 return ext==".wuhb"||ext==".rpx"||ext==".wps";
}
constexpr bool eligible(std::string_view platform,std::string_view name,std::string_view hash){
 return installablePlatform(platform)&&allowedPackage(name)&&validDigest(hash);
}
}
