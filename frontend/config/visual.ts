import {Platform} from 'react-native';
// Shared visual system for the mobile application.
export const visual={
 colors:{background:'#0B0D10',surface:'#15191F',raised:'#1E242C',border:'#536071',text:'#F5F7FA',muted:'#A7B0BC',accent:'#D7FF3F',onAccent:'#111508',discard:'#F1B3B3'},
 font:Platform.select({web:'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',ios:'System',default:'sans-serif'}),
 space:{xs:4,sm:8,md:16,lg:24},radius:{small:12,medium:18,pill:28},icon:{size:22,stroke:2},touch:48,
};
const names:Record<string,string>={action:'Azione',adventure:'Avventura',animation:'Animazione',comedy:'Commedia',crime:'Crime',documentary:'Documentario',drama:'Dramma',family:'Famiglia',fantasy:'Fantasy',history:'Storico',horror:'Horror',music:'Musica',mystery:'Mistero',romance:'Romantico','science fiction':'Fantascienza','sci-fi':'Fantascienza',thriller:'Thriller',war:'Guerra',western:'Western',kids:'Bambini',talk:'Talk show','action & adventure':'Azione e avventura','sci-fi & fantasy':'Fantascienza e fantasy'};
export const genreLabel=(value:string)=>names[value.trim().toLowerCase()]??value;
