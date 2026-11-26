// Standalone test entry only. Never used by the application export.
const path=require('node:path'),{getDefaultConfig}=require('expo/metro-config');
const root=path.resolve(__dirname,'..'),config=getDefaultConfig(root);
config.projectRoot=root;
config.watchFolders=[path.resolve(root,'../backend/app/config')];
const mocks={'@/components/AuthGate':'auth.tsx','@/services/api':'api.ts','@/services/discovery':'discovery.ts','@tanstack/react-query':'query.ts','expo-router':'router.ts','@react-navigation/native':'focus.ts','react-native-safe-area-context':'safe-area.tsx'};
config.resolver.resolveRequest=(context,name,platform)=>context.resolveRequest({...context,preferNativePlatform:platform!=='web'},mocks[name]?path.join(__dirname,'motion-fixtures',mocks[name]):name==='react-native'&&platform==='web'?path.join(__dirname,'motion-fixtures/native.tsx'):name.startsWith('@/')?path.join(root,name.slice(2)):name,platform);
module.exports=config;
