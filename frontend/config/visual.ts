import {Platform} from 'react-native';
// Shared visual system for the mobile application.
export const visual={
 colors:{background:'#0B0D10',surface:'#15191F',raised:'#1E242C',border:'#536071',text:'#F5F7FA',muted:'#A7B0BC',accent:'#D7FF3F',onAccent:'#111508',discard:'#F1B3B3'},
 font:Platform.select({web:'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',ios:'System',default:'sans-serif'}),
 space:{xs:4,sm:8,md:16,lg:24},radius:{small:12,medium:18,pill:28},icon:{size:22,stroke:2},touch:48,
};
export {genreLabel} from '@/services/genres';
