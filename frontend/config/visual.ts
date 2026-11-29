import {Platform} from 'react-native';
// Shared visual system for the mobile application.
export const visual={
 colors:{background:'#08090B',surface:'#101216',raised:'#191C22',border:'#30343B',subtleBorder:'#30343B',text:'#F4F3EF',muted:'#9298A3',accent:'#D5FF3F',reflection:'#8DA63A',onAccent:'#08090B',discard:'#F1B3B3',ambient:'#8DA63A',controlOutline:'#707783'},
 font:Platform.select({web:'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',ios:'System',default:'sans-serif'}),
 fonts:{regular:'GAAS-Manrope-400',medium:'GAAS-Manrope-500',bold:'GAAS-Manrope-700',match:'GAAS-SpaceGrotesk-700'},
 atmosphere:{colors:['#101216','#0B0D10','#08090B'] as const,locations:[0,.45,1] as const},
 space:{xs:4,sm:8,compact:12,md:16,lg:24,xl:32},radius:{small:12,medium:18,poster:22,pill:28},icon:{size:22,stroke:2},touch:48,
 type:{hero:{fontSize:30,lineHeight:35},screen:{fontSize:26,lineHeight:32},section:{fontSize:18,lineHeight:25},body:{fontSize:16,lineHeight:24},meta:{fontSize:14,lineHeight:21}},
 posterShade:{colors:['rgba(5,8,12,0)','rgba(5,8,12,.78)','rgba(5,8,12,.96)'] as const,locations:[0,.34,1] as const},
};
export {genreLabel} from '@/services/genres';
