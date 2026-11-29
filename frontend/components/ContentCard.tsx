import {visual as brand} from '@/config/visual';
import {Text} from '@/components/Typography';
import {uniqueGenres,genreLabel} from '@/services/genres';
import {theme as ui} from '@/config/theme';
import {useState,useEffect,useRef} from 'react';
import {recordUIEvent} from '@/services/diagnostics';
import { ImageBackground, Linking, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BookOpen, ChevronDown, Gamepad2, Library, MonitorPlay, Music2, Play, Search, ShoppingBag, Sparkles, Tv, X } from 'lucide-react-native';
import { Content } from '@/types/content';

function categoryLabel(type: string) {
  return {
    movie: 'Film',
    tv: 'Serie',
    anime: 'Anime',
    manga: 'Manga',
    game: 'Gioco',
    book: 'Libro',
    podcast: 'Podcast'
  }[type] ?? type;
}

export function platformHints(item: Content) {
  return [...new Set((item.availability??[]).map(offer=>offer.name))];
}

function platformBrand(platform: string) {
  const key = platform.toLowerCase();
  if (key.includes('netflix')) return { Icon: MonitorPlay, bg: '#E50914', fg: '#FFFFFF' };
  if (key.includes('prime')) return { Icon: Play, bg: '#00A8E1', fg: '#020617' };
  if (key.includes('apple')) return { Icon: Tv, bg: '#E8E6DF', fg: brand.colors.background };
  if (key.includes('crunchyroll')) return { Icon: MonitorPlay, bg: '#F47521', fg: '#050505' };
  if (key.includes('steam')) return { Icon: Gamepad2, bg: '#66C0F4', fg: '#050505' };
  if (key.includes('playstation')) return { Icon: Gamepad2, bg: '#006FCD', fg: '#FFFFFF' };
  if (key.includes('xbox')) return { Icon: Gamepad2, bg: '#107C10', fg: '#FFFFFF' };
  if (key.includes('spotify')) return { Icon: Music2, bg: '#1DB954', fg: '#050505' };
  if (key.includes('youtube')) return { Icon: Play, bg: '#FF0033', fg: '#FFFFFF' };
  if (key.includes('kindle')) return { Icon: BookOpen, bg: '#FF9900', fg: '#050505' };
  if (key.includes('google')) return { Icon: Search, bg: '#4285F4', fg: '#FFFFFF' };
  if (key.includes('open')) return { Icon: Library, bg: '#7C3AED', fg: '#FFFFFF' };
  return { Icon: ShoppingBag, bg: '#E8E6DF', fg: brand.colors.background };
}

function previewUrl(item: Content) {
  const title = item.title;
  if (item.content_type === 'game') {
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} gameplay`)}`;
  }
  if (item.content_type === 'book' || item.content_type === 'manga') {
    return `https://www.google.com/search?q=${encodeURIComponent(`${title} libro recensione trama opinioni`)}`;
  }
  if (item.content_type === 'podcast') {
    return item.external_url ?? `https://open.spotify.com/search/${encodeURIComponent(title)}`;
  }
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} trailer ufficiale`)}`;
}

function previewLabel(item: Content) {
  return item.content_type === 'podcast' ? 'Cerca podcast' : 'Cerca trailer su YouTube';
}

function emotionalCopy(item: Content) {
  if (item.explanation_source==='discovery-v1'&&item.ai_reason) return item.ai_reason;
  const signals = [...(item.moods ?? []), ...(item.genres ?? []), ...(item.tags ?? [])].slice(0, 3);
  if (signals.length >= 2) return `Dal catalogo: ${signals.join(', ')}.`;
  if (item.content_type === 'book') return 'Una storia scelta per lasciare una traccia mentale, non solo intrattenere.';
  if (item.content_type === 'podcast') return 'Una conversazione da ascoltare quando vuoi entrare in un tema, non solo riempire silenzio.';
  return 'Proposta dal catalogo. Nessuna percentuale certificata di gradimento.';
}

function aiSignals(item: Content) {
  const duration=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
  return [duration?`${duration} minuti${item.content_type==='tv'?' per episodio':''}`:'Durata non disponibile',item.genres.length?'Generi: '+uniqueGenres(item.genres).slice(0,3).map(genreLabel).join(', '):'Generi non disponibili'];
}

export function ContentCard({ item, onPlatformOpen, onHold,diagnosticContext }: { diagnosticContext?:{revision:number;card_index:number};item: Content; onPlatformOpen?: () => void; onHold?: () => void }) {
  const {width}=useWindowDimensions();const tablet=width>=900;
  const renderedAt=useRef(performance.now());
  useEffect(()=>{renderedAt.current=performance.now();const frame=requestAnimationFrame(()=>recordUIEvent('card_visible',{...diagnosticContext,render_ms:performance.now()-renderedAt.current,startup_ms:performance.now()}));return()=>cancelAnimationFrame(frame);},[item.id]);
  const [expanded, setExpanded] = useState(false);
  const heroImage = item.image_url || item.banner_url;
  const meta = [
    { label: categoryLabel(item.content_type), tone: 'category' },
    { label: `${item.release_year ?? 'Anno N/D'}`, tone: 'year' },
    { label: item.rating ? `${item.rating.toFixed(1)}` : undefined, tone: 'rating' }
  ].filter((entry) => entry.label);
  const platforms = platformHints(item);
  async function openSource() {
    onPlatformOpen?.();
    await Linking.openURL(previewUrl(item));
  }

  return (
    <View testID={"content-card-"+item.id} style={[styles.card,tablet&&{flexDirection:'row'}]}>
      <ImageBackground source={heroImage?{ uri: heroImage }:undefined} resizeMode="contain" onLoad={()=>recordUIEvent('card_image_loaded',{...diagnosticContext,image_ms:performance.now()-renderedAt.current})} style={[styles.image,tablet?{width:'42%',height:440}:{height:Math.min(340,width*.72)}]}>
        <LinearGradient colors={['rgba(15,17,21,0.02)', 'rgba(15,17,21,0.28)', 'rgba(15,17,21,0.96)']} style={styles.imageShade}>
          <View style={styles.metaRow}>
            {meta.map((entry) => (
              <Text key={entry.label} style={[styles.metaPill, entry.tone === 'rating' && styles.ratingPill]}>
                {entry.label}
              </Text>
            ))}
          </View>
          <Pressable accessibilityRole="link" accessibilityLabel={previewLabel(item)} style={styles.previewFloat} onPress={openSource}>
            <Play color={brand.colors.background} size={15} fill={brand.colors.background} />
            <Text style={styles.previewFloatText}>{previewLabel(item)}</Text>
          </Pressable>
        </LinearGradient>
      </ImageBackground>
      <View style={[styles.copy,tablet&&{flex:1}]}>
        <View style={styles.categoryLine}>
          <Text style={styles.cardCategory}>{categoryLabel(item.content_type)}</Text>
        </View>
        <Text style={styles.title}>{item.title}</Text>
        {!heroImage&&<Text style={styles.summary}>Copertina non disponibile.</Text>}
        <Text numberOfLines={2} style={styles.aiLine}>{item.description || 'Trama non disponibile.'}</Text>


        <Text numberOfLines={2} style={styles.summary}>{(item.availability??[]).length?(item.availability??[]).slice(0,2).map(o=>o.name+' · '+(({flatrate:'abbonamento',free:'gratis',ads:'con pubblicità',rent:'noleggio',buy:'acquisto'} as Record<string,string>)[o.mode]??o.mode)).join(' / '):'Disponibilità non verificata'}</Text>
        <View style={styles.infoRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Apri dettagli del titolo" style={styles.moreButton} onPress={() => setExpanded((value) => !value)} onLongPress={onHold}>
            <Text style={styles.moreText}>Dettagli</Text>
            <ChevronDown color={brand.colors.accent} size={16} style={expanded && styles.moreIconOpen} />
          </Pressable>
          <View style={styles.platformInline}>
            {platforms.slice(0, 3).map((platform) => {
              const brand = platformBrand(platform);
              const Icon = brand.Icon;
              return (
                <View key={platform} style={[styles.platformMini, { backgroundColor: brand.bg }]}>
                  <Icon color={brand.fg} size={12} strokeWidth={2.8} />
                </View>
              );
            })}
          </View>
        </View>
        <Text style={styles.summary}>{item.content_type==='tv'?'Per episodio: ':''}{(item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes)??'Durata non disponibile'}{(item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes)?' min':''} · {uniqueGenres(item.genres??[]).slice(0,3).map(genreLabel).join(', ')}</Text>


        {expanded&&<ContentDetails item={item} onClose={()=>setExpanded(false)}/>}

      </View>
    </View>
  );
}

export function ContentDetails({item,onClose}:{item:Content;onClose:()=>void}){
 const platforms=platformHints(item);
 return (        <Modal visible transparent animationType="fade" onRequestClose={() => onClose()}>
          <View style={styles.modalBackdrop}>
            <ScrollView style={styles.details} contentContainerStyle={{gap:10,padding:18}}>
              <View style={styles.modalTop}>
                <Text style={styles.modalTitle}>{item.title}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Chiudi dettagli" style={styles.closeButton} onPress={() => onClose()}>
                  <X color={brand.colors.text} size={18} />
                </Pressable>
              </View>
              <Text style={styles.modalSummary}>{item.description}</Text>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Durata</Text></View><Text style={styles.modalInsight}>{(item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes)??'Non disponibile'}{item.content_type==='tv'?' minuti per episodio':' minuti'}</Text><View style={styles.detailRow}><Text style={styles.detailLabel}>Categoria</Text>
              <Text style={styles.detailValue}>{categoryLabel(item.content_type)}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Anno</Text>
              <Text style={styles.detailValue}>{item.release_year ?? 'N/D'}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Valutazione</Text>
              <Text style={styles.detailValue}>{item.rating ? item.rating.toFixed(1) : 'N/D'}</Text>
            </View>
            <View style={styles.tagRow}>
              {[...uniqueGenres(item.genres ?? []).map(genreLabel), ...(item.moods ?? [])].slice(0, 5).map((tag) => (
                <Text key={tag} style={styles.tag}>{tag}</Text>
              ))}
            </View>
            <Text style={styles.platformTitle}>Dove trovarlo</Text>
            {!(item.availability??[]).length?<Text style={styles.modalInsight}>Disponibilità non verificata per il territorio di questa ricerca.</Text>:<>
              <Text style={styles.modalInsight}>Disponibilità memorizzata, non verificata in tempo reale.</Text>
              {(item.availability??[]).map((offer,index)=><View key={`${offer.provider_id}-${offer.mode}-${index}`}><Text style={styles.modalInsight}>{offer.name} · {({flatrate:'in abbonamento',free:'gratis',ads:'con pubblicità',rent:'noleggio',buy:'acquisto'} as Record<string,string>)[offer.mode]??offer.mode} · {offer.region} · {offer.checked_at.slice(0,10)}</Text></View>)}
            </>}
            <View style={styles.modalPlatforms}>
              {platforms.map((platform) => {
                const brand = platformBrand(platform);
                const Icon = brand.Icon;
                return (
                  <View key={platform} style={styles.platformChip}>
                    <View style={[styles.platformMini, { backgroundColor: brand.bg }]}>
                      <Icon color={brand.fg} size={12} strokeWidth={2.8} />
                    </View>
                    <Text style={styles.platformText}>{platform}</Text>
                  </View>
                );
              })}
            </View>
            </ScrollView>
          </View>
        </Modal>);
}

const styles = StyleSheet.create({
  card: {
    minHeight: 300,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: brand.colors.surface,
    borderWidth: 1,
    borderColor: brand.colors.border,
    shadowColor: brand.colors.background,
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 }
  },
  image: { height: 162 },
  imageShade: { flex: 1, justifyContent: 'space-between', alignItems: 'flex-start', padding: 14 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: 7 },
  metaPill: {
    color: brand.colors.text,
    backgroundColor: 'rgba(20,24,32,0.78)',
    borderColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderRadius: 999,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontSize: 14,
    fontWeight: '900'
  },
  ratingPill: { backgroundColor: brand.colors.accent, color: brand.colors.background, borderColor: brand.colors.accent },
  previewFloat: {
    minHeight:44,
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: 'rgba(232,230,223,0.92)'
  },
  previewFloatText: { color: brand.colors.background, fontSize: 14, fontWeight: '600' },
  copy: { gap:10,padding:16,backgroundColor:ui.colors.surface },
  categoryLine: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: 'rgba(214,255,63,0.12)', borderWidth: 1, borderColor: 'rgba(214,255,63,0.24)' },
  cardCategory: { color: brand.colors.accent, fontSize: 16, lineHeight: 24, fontWeight: '900', textTransform: 'uppercase' },
  title: { color: ui.colors.text,fontSize:24,lineHeight:30,fontWeight:'700' },
  aiLine: { color: brand.colors.text, fontSize: 12, lineHeight: 16, fontWeight: '900', textAlign: 'left' },
  summary: { color: brand.colors.muted, fontSize: 12, lineHeight: 16, fontWeight: '700', textAlign: 'left' },
  infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingTop: 1 },
  moreButton: { minHeight:44,flexDirection:'row',alignItems:'center',gap:8 },
  moreText: { color:ui.colors.accent,fontSize:16,fontWeight:'600' },
  moreIconOpen: { transform: [{ rotate: '180deg' }] },
  platformInline: { flexDirection: 'row', gap: 5 },
  platformMini: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  signalArea: { gap: 3, paddingTop: 1 },
  signalLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  signalText: {flex:1,color:ui.colors.muted,fontSize:14,lineHeight:21},
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(15,17,21,0.78)',
    padding: 22
  },
  details: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '90%',
    borderRadius: 12,
    backgroundColor: '#1D222B',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)'
  },
  modalTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  modalTitle: { flex: 1, color: ui.colors.text, fontSize: 24, lineHeight: 30, fontWeight: '700' },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.colors.raised,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)'
  },
  modalSummary: { color: ui.colors.muted, fontSize: 16, lineHeight: 24, fontWeight: '400' },
  modalInsight: { color: brand.colors.accent, fontSize: 15, lineHeight: 21, fontWeight: '900' },
  modalCommunity: { color: ui.colors.muted, fontSize: 14, lineHeight: 21, fontWeight: '400' },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  detailLabel: { color: ui.colors.muted, fontSize: 14, fontWeight: '600', textTransform: 'uppercase' },
  detailValue: { color: brand.colors.text, fontSize: 14, fontWeight: '600' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 2 },
  tag: {
    color: brand.colors.accent,
    borderColor: '#2C3514',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    overflow: 'hidden',
    fontSize: 10,
    fontWeight: '900'
  },
  platformTitle: { color: ui.colors.muted, fontSize: 14, fontWeight: '600', textTransform: 'uppercase', paddingTop: 4 },
  modalPlatforms: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, paddingTop: 2 },
  platformChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingLeft: 4,
    paddingRight: 9,
    paddingVertical: 4,
    backgroundColor: brand.colors.raised,
    borderWidth: 1,
    borderColor: brand.colors.border
  },
  platformText: { color: brand.colors.text, fontSize: 14, fontWeight: '600' }
});
