import {Platform} from 'react-native';
// Shared visual system for the mobile application.
export const visual={
 colors:{background:'#0B0D10',surface:'#15191F',raised:'#1E242C',border:'#536071',subtleBorder:'rgba(255,255,255,.08)',text:'#F5F7FA',muted:'#A7B0BC',accent:'#D7FF3F',onAccent:'#111508',discard:'#F1B3B3',ambient:'#6CA6A5'},
 font:Platform.select({web:'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',ios:'System',default:'sans-serif'}),
 space:{xs:4,sm:8,compact:12,md:16,lg:24,xl:32},radius:{small:12,medium:18,poster:22,pill:28},icon:{size:22,stroke:2},touch:48,
 type:{hero:{fontSize:30,lineHeight:35},screen:{fontSize:26,lineHeight:32},section:{fontSize:18,lineHeight:25},body:{fontSize:16,lineHeight:24},meta:{fontSize:14,lineHeight:21}},
 posterShade:{colors:['rgba(5,8,12,0)','rgba(5,8,12,.78)','rgba(5,8,12,.96)'] as const,locations:[0,.34,1] as const},
};
export {genreLabel} from '@/services/genres';
