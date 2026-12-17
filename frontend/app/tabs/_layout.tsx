import {useState} from 'react';
import {TonightNavigation} from '@/components/TonightEntry';
import {CinematicMotionProvider} from '@/components/CinematicMotion';
import {NavigationBar} from '@/components/NavigationBar';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {visual} from '@/config/visual';
import {theme} from '@/config/theme';
import { Tabs } from 'expo-router';
import { Bookmark, Search, Sparkles, User } from 'lucide-react-native';

export default function TabsLayout() {
  const insets=useSafeAreaInsets();
  const [hideDiscoverNav,setHideDiscoverNav]=useState(false);
  return (
    <TonightNavigation.Provider value={setHideDiscoverNav}><CinematicMotionProvider><Tabs
      tabBar={({state,navigation})=>hideDiscoverNav&&state.routes[state.index].name==='feed'?null:<NavigationBar active={state.routes[state.index].name} bottomInset={insets.bottom} onLongSelect={key=>{const route=state.routes.find(r=>r.name===key);if(route)navigation.emit({type:'tabLongPress',target:route.key});}} onSelect={key=>{const route=state.routes.find(r=>r.name===key);if(!route)return;const event=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});if(state.routes[state.index].key!==route.key&&!event.defaultPrevented)navigation.navigate(route.name,route.params);}}/>}
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          height: 72+insets.bottom,
          paddingBottom: Math.max(4,insets.bottom),
          paddingTop:4,
          backgroundColor: theme.colors.surface,
          borderTopColor: 'rgba(255,255,255,0.07)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.07)'
        },
        tabBarActiveTintColor: visual.colors.accent,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarIconStyle: {height:24,width:24},
        tabBarLabelPosition:'below-icon',
        tabBarLabelStyle: { fontFamily:visual.font, fontSize: 12, lineHeight:18, fontWeight: '600' }
      }}
    >
      <Tabs.Screen name="feed" options={{ title: 'Scopri', tabBarIcon: ({ color }) => <Sparkles color={color} size={22} /> }} />
      <Tabs.Screen name="search" options={{ title: 'Per te', tabBarIcon: ({ color }) => <Search color={color} size={22} /> }} />
      <Tabs.Screen name="favorites" options={{ title: 'Vault', tabBarIcon: ({ color }) => <Bookmark color={color} size={22} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profilo',tabBarIcon: ({color})=><User color={color} size={22}/> }} />
    </Tabs></CinematicMotionProvider></TonightNavigation.Provider>
  );
}
