import {useCompanionGuidance} from '@/services/companion-guidance';
import {chatCompanionEnabled} from '@/services/companion-expression';
import {TonightEntry,TonightNavigation} from '@/components/TonightEntry';
import {actionGuideKey,tonightIntent} from '@/services/tonight';
import {VaultSeal,type VaultVisualState} from '@/components/brand/VaultSeal';
import {betaAnalytics,analyticsPreferences} from '@/services/beta-analytics-runtime';
import {useSearchJourney} from '@/services/use-search-journey';
import {confirmedRating} from '@/services/confirmed-rating';
import {discoveryPosterSource,posterSource,primePosters,matchPosterSource} from '@/services/poster-source';
import {firstChatDraftKey} from '@/services/onboarding-presentation';
import {readinessGuidance,genreExceptionMessages,shouldReturnToCards,selectedChatReference,readinessChatFocus,mayEnterDirection,type DirectionCue,type ChatFocus} from '@/services/chat-presentation';
import {visual as brand} from '@/config/visual';
import {Text,TextInput} from '@/components/Typography';
import {useCinematicMotion,measureMotionRect} from '@/components/CinematicMotion';
import {observeDeparture} from '@/services/cinematic-motion';
import {proposalReasons} from '@/services/match-explanation';
import {hasDeferredResult,resultAvailable} from '@/services/guided-state';
import {FeedConfirmation,isTransientFeedNotice,useTransientFeedNotice} from '@/components/FeedConfirmation';
import {primeMatchPoster} from '@/services/match-poster';
import {canAnnounceMatch,matchBeforeSwipe,type MatchInteraction,matchRevealKey,prepareMatchPresentation,completeMatchPresentation,matchWasDismissed,dismissMatch} from '@/services/match-presentation';
import {useIsFocused} from '@react-navigation/native';
import {DiscoverHeader,ChatInvitation} from '@/components/DiscoverChrome';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MotionEntry,MotionPressable,useReducedMotion} from '@/components/Motion';
import {DecisionActions} from '@/components/DecisionActions';
import {MatchSelection} from '@/components/MatchSelection';
import {QuietAction,Sheet,uiStyles as mobile} from '@/components/MobileUI';
import {recordUIEvent,entryControlsReady,matchTiming,clarificationTiming} from '@/services/diagnostics';
import {theme as ui} from '@/config/theme';
import {DiscoveryChat} from '@/components/DiscoveryChat';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {ThumbsUp,ThumbsDown, Heart, MessageCircle, RotateCcw, Sparkles, X,User, Bookmark, Eye, HelpCircle, ChevronDown, ChevronRight } from 'lucide-react-native';
import {SwipeDeck,type SwipeDeckHandle} from '@/components/SwipeDeck';
import {motion} from '@/config/motion';
import { AppState, ActivityIndicator, Keyboard, Animated, Easing, PanResponder, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import {useGuided} from '@/services/guided';
import {decisionQueue,useDecisionQueue} from '@/services/decision-sync';
import {DecisionQueueActivity} from '@/components/DecisionQueueNotice';
import {posterWidthForHeight} from '@/services/discovery-layout';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {DiscoverCard as ContentCard,DiscoverDetails as ContentDetails} from '@/components/DiscoverCard';
import {visual as v,genreLabel} from '@/config/visual';
import { api,authSession } from '@/services/api';
import {runFeedProbe} from '@/tests/feed-probe';
import { assertDecisionSaved, decisionSaveFailure } from '@/services/decision-save';
import { Content, ContentType } from '@/types/content';
import { betaCategories, canonicalCategory, normalizeCategory, categoryLabel } from '@/config/categories';
import { useDiscovery,newRequestId,type DiscoveryIntent } from '@/services/discovery';
import { DiscoveryFilters } from '@/components/DiscoveryFilters';

let visitedTonightScope:string|undefined;

const DECISION_TAP_GUARD_MS = 500;
const PROFILE_IMAGE = 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&h=200&fit=crop&crop=faces';

const intentDictionary = [
  { keys: ['horror', 'disturbante', 'paura', 'incubo', 'angoscia'], signals: ['horror', 'oscuro', 'teso', 'psicologico', 'mistero'], cluster: 'Tensione psicologica' },
  { keys: ['psicologico', 'mente', 'identita', 'ossessione', 'collasso'], signals: ['psicologico', 'identita', 'spiazzante', 'teso', 'noir'], cluster: 'Collasso interiore' },
  { keys: ['fantascienza', 'sci-fi', 'spazio', 'cosmico', 'futuro'], signals: ['fantascienza', 'spazio', 'intelligente', 'cyberpunk', 'primo contatto'], cluster: 'Orbite mentali' },
  { keys: ['malinconico', 'triste', 'solitudine', 'solo', 'nostalgico'], signals: ['malinconico', 'emotivo', 'dramma', 'lirico', 'intimo'], cluster: 'Bellezza malinconica' },
  { keys: ['conforto', 'comfort', 'calmo', 'leggero', 'coccola'], signals: ['confortante', 'caldo', 'ottimista', 'romance', 'famiglia scelta'], cluster: 'Rifugio morbido' },
  { keys: ['veloce', 'adrenalina', 'ritmo', 'azione', 'fast'], signals: ['ritmo alto', 'avventura', 'thriller', 'sopravvivenza', 'epico'], cluster: 'Impulso rapido' },
  { keys: ['filosofico', 'profondo', 'esistenziale', 'pensare', 'strano'], signals: ['intelligente', 'denso', 'strano', 'fantascienza', 'identita'], cluster: 'Tensione esistenziale' },
  { keys: ['romantico', 'amore', 'romance', 'sentimentale'], signals: ['romance', 'emotivo', 'caldo', 'glamour', 'intimo'], cluster: 'Magnetismo emotivo' },
  { keys: ['fantasy', 'magia', 'mito', 'epico'], signals: ['fantasy', 'mitologia', 'magia', 'epico', 'trasformazione'], cluster: 'Mito e meraviglia' }
];

type Decision = {
  item: Content;
  choice: 'left' | 'right' | 'superlike';
};

type DecisionSession = {
  id: string;
  category: string;
  decision_count: number;
  target_decisions: number;
  status: string;
};

type Top3Result = {
  content: Content;
  score: number;
  reason: string;
  matched_signals: string[];
  rank_type: string;
  confidence_score?: number;
  match_level?: string;
};

type InteractionResult = {
  ok: boolean;
  decision_count: number;
  target_decisions: number;
  session_completed: boolean;
  top_3: Top3Result[];
};

type SwipeResult = {
  interaction_saved: boolean;
  taste_updated: boolean;
  compatibility_score: number;
  should_trigger_match: boolean;
  match_type: 'NONE' | 'LIKE_MATCH' | 'SUPER_LIKE_MATCH';
  vault_updated: boolean;
  remaining_super_likes: number;
  profile_update: { added_tags: string[]; removed_or_penalized_tags: string[] };
};

type GestureChoice = 'left' | 'right' | 'superlike';
type SaveAttempt = {
  item: Content;
  scope: number;
  phase: 'saving' | 'error' | 'uncertain';
  message: string;
};
type MatchKind = 'like' | 'super';
type MatchState = {
  kind: MatchKind;
  title: string;
  copy: string;
};
type ChatMessage = { role: 'user' | 'assistant'; content: string };
type IntentSession = {
  id: string;
  session_title: string;
  user_intent_summary: string;
  category: ContentType;
  genres: string[];
  moods: string[];
  energy: string[];
  boost_tags: string[];
  exclude_tags: string[];
  mainstream_level?: string;
};
type AiIntentChatOut = {
  provider: string;
  assistant_message: string;
  questions: string[];
  intent: {
    session_title: string;
    user_intent_summary: string;
    category: ContentType;
    genres: string[];
    moods: string[];
    energy: string[];
    feed_query: { boost_tags: string[]; exclude_tags: string[] };
  };
  ready_to_start: boolean;
  intent_session?: IntentSession;
};

function collectSignals(decisions: Decision[]) {
  const liked = decisions.filter((entry) => entry.choice !== 'left');
  return liked.flatMap(({ item }) => [...(item.genres ?? []), ...(item.tags ?? []), ...(item.moods ?? [])].map((value) => value.toLowerCase()));
}

function itemSignals(item: Content) {
  return [...(item.genres ?? []), ...(item.tags ?? []), ...(item.moods ?? []), item.title, item.description]
    .filter(Boolean)
    .map((value) => value.toLowerCase());
}

function interpretIntent(text: string) {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return { active: false, signals: [] as string[], clusters: [] as string[] };

  const signals = new Set<string>();
  const clusters = new Set<string>();
  intentDictionary.forEach((entry) => {
    if (entry.keys.some((key) => normalized.includes(key))) {
      entry.signals.forEach((signal) => signals.add(signal));
      clusters.add(entry.cluster);
    }
  });

  normalized
    .split(/[\s,.;:!?]+/)
    .filter((word) => word.length > 3)
    .forEach((word) => signals.add(word));

  return { active: true, signals: [...signals], clusters: [...clusters].slice(0, 3) };
}

function scoreIntent(item: Content, signals: string[]) {
  if (!signals.length) return 0;
  const haystack = itemSignals(item).join(' ');
  return signals.reduce((score, signal) => score + (haystack.includes(signal) ? 18 : 0), 0);
}

function intentFeedback(text: string, clusters: string[], signals: string[]) {
  if (!text.trim()) return 'Feed Identita attivo. Muoviti nel gusto, una scelta alla volta.';
  const visibleSignals = signals.slice(0, 3).join(' + ');
  if (clusters.length) return `Sto cercando segnali piu vicini a ${clusters.join(' / ')}. Profilo spostato verso ${visibleSignals}.`;
  return `Il feed si sta piegando verso "${text.trim()}".`;
}

function compatibility(item: Content, decisions: Decision[]) {
  const signals = collectSignals(decisions);
  const itemSignals = [...(item.genres ?? []), ...(item.tags ?? []), ...(item.moods ?? [])].map((value) => value.toLowerCase());
  const overlap = itemSignals.filter((signal) => signals.includes(signal)).length;
  const choice = decisions.find((entry) => entry.item.id === item.id)?.choice;
  const choiceBonus = choice === 'superlike' ? 24 : choice === 'right' ? 16 : choice === 'left' ? -10 : 0;
  const quality = Math.min((item.rating || 0) * 4, 36);
  const popularity = Math.min((item.popularity || 0) / 4, 22);
  return Math.max(1, Math.min(99, Math.round(quality + popularity + overlap * 9 + choiceBonus)));
}

function matchReason(item: Content, decisions: Decision[]) {
  const signals = collectSignals(decisions);
  const matches = [...(item.moods ?? []), ...(item.genres ?? []), ...(item.tags ?? [])]
    .filter((value) => signals.includes(value.toLowerCase()))
    .slice(0, 3);
  if (matches.length) return `Scelto per ${matches.join(', ')}: sono segnali emersi dalle tue decisioni.`;
  return `Scelto per qualita, popolarita e coerenza con la categoria.`;
}

function platformHints(item: Content) {
  return [...new Set((item.availability??[]).map(offer=>offer.name))];
}

function matchMicrocopy(item: Content, type: MatchKind) {
  const signal = item.moods?.[0] ?? item.genres?.[0] ?? 'il tuo gusto';
  if (type === 'super') return `Identity drift detected: + ${signal}. This aligns with your strongest signals.`;
  return `The system detected high emotional affinity with ${signal}.`;
}

export default function Feed() {return <AuthGate mode="authenticated"><FeedContent/></AuthGate>;}

function FeedContent() {
  const screenFocused=useIsFocused();
  const {width:windowWidth,height:windowHeight,fontScale}=useWindowDimensions();
  const [cardViewportHeight,setCardViewportHeight]=useState<number>();
  const [stageDockHeight,setStageDockHeight]=useState<number>();
  const stageSize=windowHeight>=520&&fontScale<=1.3?{
   width:Math.min(512,windowWidth-12),
   height:Math.max(388,Math.min(800,(cardViewportHeight??windowHeight-96)-4)),
  }:undefined;

  const client = useQueryClient();
  const params = useLocalSearchParams<{ category?: string; tonight?: string; entry?: string }>();
  const mirroredCategory=useRef(normalizeCategory(params.category));
  const initialCategory=useRef(params.category ? normalizeCategory(params.category) as 'movie'|'tv':undefined);
  const discovery=useDiscovery(initialCategory.current);
  const queue=useDecisionQueue();const auth=useAuthState();
  const optimistic=!!discovery.config?.guided_ready;
  const guided=useGuided(discovery.state,optimistic,discovery.initialSession);const guidedLive=useRef(guided);guidedLive.current=guided;
  const optimisticSeen=useRef(new Set<string>());
  const cinema=useCinematicMotion(),cinemaRef=useRef(cinema);cinemaRef.current=cinema;
  const posterOrigin=useRef<View>(null),visibleMotionCard=useRef<string>();
  const deck=useRef<SwipeDeckHandle>(null);const [savedCard,setSavedCard]=useState<string>();const [vaultFeedback,setVaultFeedback]=useState<{id:string;state:VaultVisualState}>();
  const startupTime=useRef(performance.now());const measuredFirst=useRef(false);
  const [actionGuide,setActionGuide]=useState(false);
  const companionGuidance=useCompanionGuidance();
  const firstGuidedCard=useRef<{owner:string;id:string}>();
  const draftOwner=auth.profile?.id;const draftEdited=useRef(false);
  const scope=draftOwner&&Number.isInteger(auth.revision)?draftOwner+':'+auth.revision:undefined;
  const [enteredScope,setEnteredScope]=useState<string>();
  const [newFilters,setNewFilters]=useState<DiscoveryIntent>();
  const [entryStarting,setEntryStarting]=useState(false);
  const [entryNeedsReload,setEntryNeedsReload]=useState(false);
  const entryFlight=useRef(false);
  const hideDiscoverNav=useContext(TonightNavigation);
  const entering=!!scope&&scope!==visitedTonightScope&&scope!==enteredScope&&params.entry!=='onboarding'&&params.tonight!=='1';
  const showWelcome=entering&&!newFilters;
  const [guide,setGuide]=useState<{owner:string;seen:boolean}>();
  const markEntered=()=>{
    if(!scope)return;
    visitedTonightScope=scope;
    setEnteredScope(scope);
  };
  useEffect(()=>{
    if(params.entry==='onboarding'&&scope){
      markEntered();
      router.setParams({entry:undefined});
    }
  },[params.entry,scope]);
  useEffect(()=>{
    hideDiscoverNav(screenFocused&&showWelcome);
    return()=>hideDiscoverNav(false);
  },[hideDiscoverNav,screenFocused,showWelcome]);
  useEffect(()=>{
    let current=true;
    setActionGuide(false);
    setGuide(undefined);
    if(draftOwner)void AsyncStorage.getItem(actionGuideKey(draftOwner)).then(value=>{
      if(current)setGuide({owner:draftOwner,seen:value==='seen'});
    }).catch(()=>{});
    return()=>{current=false;};
  },[draftOwner]);
  function closeActionGuide(){
    setActionGuide(false);
    if(!draftOwner)return;
    setGuide({owner:draftOwner,seen:true});
    void AsyncStorage.setItem(actionGuideKey(draftOwner),'seen').catch(()=>{});
  }
  const discoveryLive=useRef(discovery);discoveryLive.current=discovery;
  const visited=useRef(false);
  const [filtersOpen,setFiltersOpen]=useState(false);
  const [browsed,setBrowsed]=useState<string[]>([]);
  const [category, setCategory] = useState<ContentType>(() => normalizeCategory(params.category));
  const [sessionError, setSessionError] = useState(false);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [session, setSession] = useState<DecisionSession>();
  const [backendTop3, setBackendTop3] = useState<Top3Result[]>([]);
  const [resultsOpen, setShowResults] = useState(false);
  const [visibleResultScope,setVisibleResultScope]=useState('');
  const resultScope=`${auth.profile?.id}:${guided.session?.id}:${guided.session?.feed_revision}`;
  const currentResult=guided.session?.category===discovery.state?.intent.category&&resultAvailable(guided.session,discovery.state?.feed_revision);
  const deferredResult=guided.session?.category===discovery.state?.intent.category
    &&guided.session?.feed_revision===discovery.state?.feed_revision&&hasDeferredResult(guided.session);
  const chosenResult=guided.session?.status==='CHOSEN'||(deferredResult&&guided.session?.persisted_status==='CHOSEN');
  const showResults=resultsOpen&&(!optimistic||(visibleResultScope===resultScope&&currentResult));
  const [intentDraft, setIntentDraft] = useState('');
  const [intentSession, setIntentSession] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const [aiDraft, setAiDraft] = useState('');
  const [aiMessages, setAiMessages] = useState<ChatMessage[]>([]);
  const [aiQuestions, setAiQuestions] = useState<string[]>([]);
  const [aiSummary, setAiSummary] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [activeIntent, setActiveIntent] = useState<IntentSession>();
  const [matchState, setMatchState] = useState<MatchState>();
  const [analysis,setAnalysis]=useState<{item:Content;reasons:string[]}>();
  const heldAnalysis=analysis?.item;
  const [ratingCard,setRatingCard]=useState<Content>();const [ratingUncertain,setRatingUncertain]=useState(false);const [axisBusy,setAxisBusy]=useState(false);const axisLock=useRef(false);const [localNotice,setLocalNotice]=useState('');const [reasonCard,setReasonCard]=useState('');
  const [choicesOpen,setChoicesOpen]=useState(false);
  useEffect(()=>{if(!ratingCard)setRatingUncertain(false);},[ratingCard]);
  useTransientFeedNotice(localNotice,setLocalNotice);
  const [premiumPrompt, setPremiumPrompt] = useState(false);
  const [resultTransition, setResultTransition] = useState(false);
  const [saveAttempt, setSaveAttempt] = useState<SaveAttempt>();
  const [savePending, setSavePending] = useState(false);
  const saveInFlight = useRef(false);
  const lastDecisionPress = useRef(0);
  const saveScope = useRef(0);
  const matchInteractions=useRef(new Map<string,MatchInteraction>());
  const focused = useRef(false);
  const mounted = useRef(true);
  const unresolvedDecisions = useRef(new Set<string>());
  const viewedAt = useRef(Date.now());

  const matchOpacity = useRef(new Animated.Value(0)).current;
  const reduceMotion=useReducedMotion(),reducedMotion=useRef(reduceMotion);
  reducedMotion.current=reduceMotion;
  const matchScale = useRef(new Animated.Value(0.9)).current;
  const matchGlow = useRef(new Animated.Value(0)).current;
  const cardOpacity = useRef(new Animated.Value(1)).current;
  const cardScale = useRef(new Animated.Value(1)).current;
  const cardLift = useRef(new Animated.Value(0)).current;
  const arrival=useRef(new Animated.Value(1)).current;
  const directionStyle=useMemo(()=>({
    opacity:arrival.interpolate({inputRange:[0,1],outputRange:[.78,1]}),
    transform:[
      {translateY:arrival.interpolate({inputRange:[0,1],outputRange:[14,0]})},
      {scale:arrival.interpolate({inputRange:[0,1],outputRange:[.984,1]})},
    ],
  }),[arrival]);
  const resultOpacity = useRef(new Animated.Value(0)).current;
  const resultScale = useRef(new Animated.Value(0.96)).current;
  const actionLocked = useRef(false);
  const interpretedIntent = useMemo(() => interpretIntent(intentSession), [intentSession]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const invalidateSaveScope = useCallback(() => {
    saveScope.current += 1;
    matchInteractions.current.clear();
    actionLocked.current = false;
    if (mounted.current) setSaveAttempt(undefined);
  }, []);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    if(visited.current&&discoveryLive.current.ready){void discoveryLive.current.reload(false);}
    visited.current=true;
    return () => {
      focused.current = false;
      cinemaRef.current?.cancel();
      setShowResults(false);
      invalidateSaveScope();
    };
  }, [invalidateSaveScope]));

  useEffect(()=>{
    const leave=()=>{
      cinemaRef.current?.cancel();
      setShowResults(false);
      invalidateSaveScope();
    };
    const native=AppState.addEventListener('change',state=>{if(Platform.OS!=='web'&&state!=='active')leave();});
    const web=()=>{if(document.hidden)leave();};
    if(Platform.OS==='web')document.addEventListener('visibilitychange',web);
    return()=>{native.remove();if(Platform.OS==='web')document.removeEventListener('visibilitychange',web);};
  },[invalidateSaveScope]);

  useEffect(() => {
    if(!discovery.booted||discovery.ready)return;
    let active = true;
    async function createSession() {
      setSessionError(false);
      try {
        const { data } = await api.post<DecisionSession>('/sessions', { category, feed_revision:discovery.state?.feed_revision });
        if (active) setSession(data);
      } catch { if (active) setSessionError(true); }
    }
    createSession();
    return () => {
      active = false;
    };
  }, [category,discovery.booted,discovery.ready]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['decision-feed', category, session?.id, activeIntent?.id],
    queryFn: async () => {
      const response = await api.get<Content[]>('/feed', {
        params: {
          category,
          session_id: session?.id,
          intent_session_id: activeIntent?.id,
          boost_tags: activeIntent?.boost_tags?.join(','),
          exclude_tags: activeIntent?.exclude_tags?.join(','),
          mainstream_level: activeIntent?.mainstream_level ?? 'mixed'
        }
      });
      return response.data;
    },
    staleTime: 1000 * 60 * 10
    ,enabled:discovery.booted&&!discovery.ready
  });

  const pool = useMemo(() => {
    const seen = new Set<string>();
    return (discovery.ready?discovery.items:(data ?? [])).filter((entry) => {
      const key = entry.id;
      if (entry.content_type !== category || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [category, data,discovery.ready,discovery.items]);
  const decidedIds = useMemo(() => new Set([...decisions.map((entry) => entry.item.id),...browsed,...queue.records.map(record=>record.content_id)]), [decisions,browsed,queue.records]);
  const rankedPool = useMemo(() => {
    if (discovery.ready||!interpretedIntent.active) return pool;
    return [...pool].sort((a, b) => {
      const intentDelta = scoreIntent(b, interpretedIntent.signals) - scoreIntent(a, interpretedIntent.signals);
      if (intentDelta !== 0) return intentDelta;
      return (b.popularity ?? 0) - (a.popularity ?? 0);
    });
  }, [pool, interpretedIntent]);
  const currentAttempt = saveAttempt?.scope === saveScope.current ? saveAttempt : undefined;
  // A background Feed refresh can already exclude the card after LONG_VIEW.
  // Keep the attempted card visible until the explicit swipe is confirmed.
  const item = currentAttempt?.item ?? rankedPool.find((entry) => !decidedIds.has(entry.id));
  visibleMotionCard.current=showResults?undefined:item?.id;
  const [chatFocus,setChatFocus]=useState<{mode:ChatFocus;reference?:Content}>({mode:'auto'});
  const chatEpoch=useRef(0),chatOpen=useRef(aiOpen),chatSubmitting=useRef(false),submissionEpoch=useRef(0),draftLive=useRef(aiDraft);chatOpen.current=aiOpen;draftLive.current=aiDraft;
  useEffect(()=>{chatEpoch.current++;if(aiOpen)setChatFocus({mode:'auto'});},[aiOpen]);
  const chatContext=chatFocus.reference;
  const [directionRevealRevision,setDirectionRevealRevision]=useState<DirectionCue>();
  const directionPlayed=useRef<DirectionCue>();
  useEffect(()=>{setDirectionRevealRevision(undefined);},[auth.profile?.id]);
  function closeChat(){chatEpoch.current++;Keyboard.dismiss();setAiOpen(false);}
  async function changeChatFocus(mode:ChatFocus){chatEpoch.current++;if(!await discovery.cancelChat())return;submissionEpoch.current++;chatSubmitting.current=false;setAiLoading(false);setChatFocus(current=>({mode,reference:mode==='title'?current.reference:undefined}));}

  const uncertainDecision = !!item && !savePending && unresolvedDecisions.current.has(item.id);
  const actionsDisabled = !optimistic || axisBusy || (optimistic ? queue.loading||!!queue.error||!guided.session||guided.busy||chosenResult||!['VALIDATING','ACTIVE','READY'].includes(guided.session.status)||queue.records.length>=24||queue.account!==auth.profile?.id||resultTransition||discovery.busy : savePending || uncertainDecision || resultTransition);
  const cardBusy=axisBusy||discovery.busy||resultTransition;
  const cardIsLoading = (discovery.ready?(discovery.loading&&pool.length===0):(!discovery.booted||isLoading)) && !currentAttempt;
  const saveMessage = currentAttempt?.message ?? (savePending
    ? 'Una scelta precedente è ancora in salvataggio…'
    : uncertainDecision ? decisionSaveFailure(undefined, true).message : undefined);
  const matchIntent=guided.session?.feed_revision===discovery.state?.feed_revision?discovery.state?.intent:undefined;
  const topMatches = optimistic ? (guided.session?.final_items??[]).map(content=>({
    item:content,
    reason:proposalReasons(content,matchIntent).join(' '),
  })) : backendTop3.map(entry=>({item:entry.content,reason:proposalReasons(entry.content,matchIntent).join(' ')}));
  const cardReasons=item?proposalReasons(item,discovery.state?.intent):[];
  function openAnalysis(content:Content){
    setAnalysis({item:content,reasons:proposalReasons(content,showResults?matchIntent:discovery.state?.intent)});
  }
  function showMatchReason(content:Content){
    setReasonCard(proposalReasons(content,matchIntent).join('\n\n')||'Per questo titolo non ho un motivo personale da mostrare.');
  }

  const matchArtworkKey=topMatches.slice(0,3).map(x=>x.item.image_url??'').join('|');
  useEffect(()=>{if(resultAvailable(guided.session,discovery.state?.feed_revision))topMatches.slice(0,3).forEach(x=>void primeMatchPoster(matchPosterSource(x.item.image_url)));},[guided.session?.status,discovery.state?.feed_revision,matchArtworkKey]);

  useEffect(()=>{const visible=showResults?topMatches[0]?.item:!actionsDisabled?item:undefined;
    if(visible&&!cardIsLoading)entryControlsReady(visible.id);
  },[showResults,topMatches[0]?.item.id,item?.id,actionsDisabled,cardIsLoading]);

  useEffect(() => {
    viewedAt.current = Date.now();
    cardOpacity.setValue(1);
    cardScale.setValue(1);
    cardLift.setValue(0);
  }, [item?.id, rankedPool, decidedIds, cardOpacity, cardScale, cardLift]);
  const [nextCard,spareCard]=useMemo(()=>{
    const upcoming:Content[]=[];
    for(const card of rankedPool){
      if(card.id===item?.id||decidedIds.has(card.id))continue;
      upcoming.push(card);
      if(upcoming.length===2)break;
    }
    return upcoming;
  },[rankedPool,decidedIds,item?.id]);
  const nextPosterUrl=stageSize?discoveryPosterSource(nextCard?.image_url,stageSize.width,stageSize.height):posterSource(nextCard?.image_url,416);
  const sparePosterUrl=stageSize?undefined:posterSource(spareCard?.image_url,416);
  useEffect(()=>{primePosters([nextPosterUrl,sparePosterUrl]);},[nextPosterUrl,sparePosterUrl]);

  useEffect(()=>{
    if(item&&!measuredFirst.current){measuredFirst.current=true;requestAnimationFrame(()=>console.info('GAAS_UI first_card_ms',Math.round(performance.now()-startupTime.current)));}
  },[item?.id]);
  useEffect(()=>{const result=queue.lastReceipt;if(result?.remaining_super_likes!==undefined)discovery.updateSuperQuota(result.remaining_super_likes);},[queue.lastReceipt]);
  const [draftRestoredOwner,setDraftRestoredOwner]=useState<string>();
  const firstSearch=useRef<string>();
  useEffect(()=>{
    let active=true;
    draftEdited.current=false;
    setAiDraft('');
    setDraftRestoredOwner(undefined);
    if(draftOwner)void AsyncStorage.getItem(firstChatDraftKey(draftOwner)).catch(()=>null).then(value=>{
      if(!active)return;
      if(!draftEdited.current&&value)setAiDraft(value);
      setDraftRestoredOwner(draftOwner);
    });
    return()=>{active=false;};
  },[draftOwner]);
  function changeDraft(value:string){
    draftEdited.current=true;
    draftLive.current=value;
    setAiDraft(value);
    if(draftOwner)void AsyncStorage.setItem(firstChatDraftKey(draftOwner),value).catch(()=>{});
  }

  useEffect(()=>{const state=discovery.state;const owner=auth.profile?.id;
    if(process.env.EXPO_PUBLIC_GAAS_FEED_PROBE==='1'&&state&&owner&&item){void runFeedProbe(api,state.intent.category,state.feed_revision,owner,()=>authSession.getState().profile?.id===owner&&discoveryLive.current.state?.feed_revision===state.feed_revision).catch(()=>console.info('GAAS_BENCH aborted_without_replay'));}
  },[discovery.state?.feed_revision,item?.id,auth.profile?.id]);
  function resetSession(nextCategory = category) {
    const available = normalizeCategory(nextCategory);
    if(discovery.ready&&discovery.state?.intent.category===available)return;
    invalidateSaveScope();
    if(discovery.ready&&discovery.state){void applyResearchChange(()=>discovery.updateIntent({...discovery.state!.intent,category:available as 'movie'|'tv'}));return;}
    setCategory(available);
    router.setParams({ category: available });
    setDecisions([]);
    setSession(undefined);
    setBackendTop3([]);
    setShowResults(false);
    setIntentDraft('');
    setIntentSession('');
    setActiveIntent(undefined);
  }

  useEffect(() => {
    const next = normalizeCategory(params.category);
    if(next===mirroredCategory.current)return;
    mirroredCategory.current=next;
    if (next !== category) resetSession(next);
  }, [params.category]);

  useEffect(()=>{
    if(!discovery.state)return;
    invalidateSaveScope();mirroredCategory.current=discovery.state.intent.category;setCategory(discovery.state.intent.category);router.setParams({category:discovery.state.intent.category});
    setBrowsed([]);setDecisions([]);optimisticSeen.current.clear();setShowResults(false);
  },[auth.profile?.id,discovery.state?.feed_revision]);
  useEffect(()=>{
    if(discovery.ready&&!discovery.loading&&!discovery.busy&&!discovery.pageLoading&&!discovery.pageError&&pool.filter(entry=>!decidedIds.has(entry.id)).length<=5&&discovery.page&&discovery.page.next_offset!==null)void discovery.more();
  },[pool.length,decidedIds.size,discovery.page?.next_offset,discovery.state?.feed_revision,discovery.ready,discovery.loading,discovery.busy,discovery.pageLoading,discovery.pageError]);

  function submitIntent() {
    const value = intentDraft.trim();
    if (!value) return;
    invalidateSaveScope();
    setIntentSession(value);
  }

  function clearIntent() {
    invalidateSaveScope();
    setIntentDraft('');
    setIntentSession('');
    setActiveIntent(undefined);
    client.invalidateQueries({ queryKey: ['decision-feed'] });
  }

  function revealRevision(revision=discovery.currentRevision()){
    if(draftOwner&&revision!==undefined&&authSession.getState().profile?.id===draftOwner){
      setDirectionRevealRevision({owner:draftOwner,revision});
    }
  }

  async function applyResearchChange(apply:()=>Promise<boolean>){
    const previous=discovery.currentRevision(),changed=await apply();
    const next=discovery.currentRevision();
    if(changed&&next!==previous)revealRevision(next);
    return changed;
  }

  useLayoutEffect(()=>{
    const cardId=cardIsLoading||showResults||entering||isError||discovery.pageError?undefined:item?.id;
    if(!mayEnterDirection(directionRevealRevision,directionPlayed.current,{owner:draftOwner,revision:discovery.state?.feed_revision,cardId,
      focused:screenFocused,chatOpen:aiOpen||filtersOpen})||!item)return;
    directionPlayed.current=directionRevealRevision;
    if(reduceMotion)return;
    primePosters([stageSize?discoveryPosterSource(item.image_url,stageSize.width,stageSize.height):posterSource(item.image_url,416)]);
    arrival.setValue(0);
    const transition=Animated.timing(arrival,{toValue:1,duration:motion.research,easing:motion.ease,useNativeDriver:true,isInteraction:false});
    transition.start();
    return()=>{transition.stop();arrival.setValue(1);};
  },[directionRevealRevision,aiOpen,filtersOpen,item?.id,cardIsLoading,showResults,entering,isError,discovery.pageError,
    discovery.state?.feed_revision,reduceMotion,screenFocused,draftOwner,arrival]);

  async function sendAiMessage(text = aiDraft,mode:ChatFocus=chatFocus.mode,resolve?:string) {
    const message=text.trim();if(!message||chatSubmitting.current||aiLoading||!discovery.ready)return;
      const effectiveMode:ChatFocus=readinessChatFocus(mode,message,!!clarification?.question,!!resolve);
    const scope=chatEpoch.current,owner=auth.profile?.id,submission=++submissionEpoch.current;chatSubmitting.current=true;setAiLoading(true);
    try{journey.interaction();const outcome=await discovery.chat(message,selectedChatReference(effectiveMode,chatContext?.id),[],{focus:effectiveMode,resolve_focus_request_id:resolve,onLocal:(request_id)=>{if(clarification?.question&&discovery.state)clarificationTiming.message(request_id,discovery.state.feed_revision);if(effectiveMode==='independent')setChatFocus({mode:'auto'});else if(resolve)setChatFocus(current=>({...current,mode:effectiveMode}));if(draftLive.current.trim()===message)changeDraft('');}});
      if(outcome&&message==='Rifiuto questa proposta')betaAnalytics.emit('proposal_rejected',{},'response_confirmed',outcome.request_id);
      if(outcome&&outcome.feed_updated&&!outcome.operation_replayed)clarificationTiming.intent(outcome.request_id,outcome.feed_revision);
      if(outcome&&owner&&shouldReturnToCards(outcome,{current:chatOpen.current&&chatEpoch.current===scope&&authSession.getState().profile?.id===owner&&!draftLive.current.trim(),revision:discovery.currentRevision()})){Keyboard.dismiss();setLocalNotice('Ricerca aggiornata');revealRevision(outcome.feed_revision);setAiOpen(false);}
    }finally{if(submissionEpoch.current===submission){chatSubmitting.current=false;setAiLoading(false);}}
  }

  function startIntentSession() {
    invalidateSaveScope();
    setAiOpen(false);
    setDecisions([]);
    setShowResults(false);
    setBackendTop3([]);
    client.invalidateQueries({ queryKey: ['decision-feed'] });
  }

  async function recordInteraction(current: Content, interactionType: 'LIKE' | 'DISLIKE' | 'SAVE' | 'CLICK_PLATFORM' | 'LONG_VIEW', canApply = () => true) {
    const { data: result } = await api.post<InteractionResult>('/interaction', {
      content_id: current.id,
      interaction_type: interactionType,
      session_id: session?.id,
      watch_time: Math.round((Date.now() - viewedAt.current) / 1000)
    });
    if (result.top_3?.length && canApply()) setBackendTop3(result.top_3);
    return result;
  }

  async function recordSwipe(current: Content, swipeType: GestureChoice | 'unseen') {
    const { data: result } = await api.post<SwipeResult>('/swipes', {
      content_id: current.id,
      swipe_type: swipeType,request_id:newRequestId(),expected_version:current.decision_version??0
    });
    return result;
  }

  async function loadTop3(canApply = () => true) {
    if (!session?.id) return [];
    const { data: result } = await api.get<{ top_3: Top3Result[] }>(`/top3/${session.id}`);
    if (canApply()) setBackendTop3(result.top_3 ?? []);
    return result.top_3 ?? [];
  }

  async function trackPlatformClick() {
    if (!item || saveInFlight.current || unresolvedDecisions.current.has(item.id)) return;
    await recordInteraction(item, 'CLICK_PLATFORM');
  }

  function showMatchAnimation(current: Content, kind: MatchKind) {
    setMatchState({
      kind,
      title: kind === 'super' ? 'CORE SIGNAL DETECTED' : 'Signal detected.',
      copy: kind === 'super' ? `Vault updated. ${matchMicrocopy(current, kind)}` : matchMicrocopy(current, kind)
    });
    matchOpacity.setValue(0);
    matchScale.setValue(kind === 'super' ? 0.86 : 0.96);
    matchGlow.setValue(0);
    Animated.parallel([
      Animated.timing(matchOpacity, { toValue: 1, duration: kind === 'super' ? 260 : 180, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(matchScale, { toValue: 1, friction: kind === 'super' ? 6 : 8, tension: kind === 'super' ? 72 : 86, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(matchGlow, { toValue: 1, duration: kind === 'super' ? 420 : 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(matchGlow, { toValue: 0.62, duration: kind === 'super' ? 520 : 260, easing: Easing.inOut(Easing.quad), useNativeDriver: true })
      ])
    ]).start(() => {
      Animated.sequence([
        Animated.delay(kind === 'super' ? 760 : 360),
        Animated.timing(matchOpacity, { toValue: 0, duration: kind === 'super' ? 360 : 260, easing: Easing.in(Easing.cubic), useNativeDriver: true })
      ]).start(() => setMatchState(undefined));
    });
  }

  function dissolveCard(type: GestureChoice, onDone: () => void) {
    const delay = type === 'left' ? 0 : 200;
    const duration = type === 'superlike' ? 520 : type === 'right' ? 360 : 260;
    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(cardOpacity, { toValue: 0, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(cardScale, { toValue: type === 'superlike' ? 0.965 : 0.975, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(cardLift, { toValue: type === 'superlike' ? -16 : type === 'right' ? -8 : 8, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true })
      ])
    ]).start(() => {
      onDone();
      requestAnimationFrame(() => {
        cardOpacity.setValue(1);
        cardScale.setValue(1);
        cardLift.setValue(0);
        actionLocked.current = false;
      });
    });
  }

  function showResultAnimation(onDone: () => void) {
    setResultTransition(true);
    resultOpacity.setValue(0);
    resultScale.setValue(0.96);
    Animated.sequence([
      Animated.parallel([
        Animated.timing(resultOpacity, { toValue: 1, duration: reducedMotion.current?0:260, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.spring(resultScale, { toValue: 1, friction: 8, tension: 72, useNativeDriver: true })
      ]),
      Animated.delay(520),
      Animated.timing(resultOpacity, { toValue: 0, duration: reducedMotion.current?0:260, easing: Easing.in(Easing.cubic), useNativeDriver: true })
    ]).start(() => {
      setResultTransition(false);
      onDone();
    });
  }

  useEffect(()=>{setSavedCard(undefined);cinemaRef.current?.cancel();},[auth.profile?.id,discovery.state?.feed_revision]);
  useEffect(()=>{cinemaRef.current?.cancel();},[showResults]);
  useEffect(()=>{setVaultFeedback(undefined);},[auth.profile?.id,discovery.state?.feed_revision,screenFocused]);
  async function bookmark(card:Content){
    if(axisLock.current)return;
    if(vaultFeedback?.id===card.id&&vaultFeedback.state==='error'){
      setAnalysis(undefined);
      closeChat();
      router.push('/tabs/favorites');
      return;
    }
    axisLock.current=true;setAxisBusy(true);setVaultFeedback({id:card.id,state:'pending'});
    const scope=saveScope.current,owner=auth.profile?.id;
    const applicable=()=>mounted.current&&focused.current&&scope===saveScope.current&&authSession.getState().profile?.id===owner;
    try{
      const r=await api.post('/favorites/'+card.id);if(r.data.ok!==true)throw Error();
      if(applicable()){setSavedCard(card.id);setVaultFeedback({id:card.id,state:'saved'});setLocalNotice('Salvato nel Vault');if(r.data.created===true)void guided.reload();
      }
    }catch{if(applicable())setVaultFeedback({id:card.id,state:'error'});}
    finally{axisLock.current=false;if(mounted.current)setAxisBusy(false);}
  }
  async function markSeen(card:Content){
   if(axisLock.current||ratingUncertain)return;axisLock.current=true;setAxisBusy(true);
   const scope=saveScope.current,owner=auth.profile?.id,origin=measureMotionRect(posterOrigin);
   const applicable=()=>mounted.current&&focused.current&&scope===saveScope.current&&authSession.getState().profile?.id===owner;
   try{const r=await api.post('/swipes/consumption',{content_id:card.id,consumed:true,request_id:newRequestId()});if(r.data.consumption_saved!==true)throw Error();
    if(!applicable())return;setRatingCard(undefined);setLocalNotice('Segnato come già visto. Nessun giudizio e nessun salvataggio automatico.');
    if(!r.data.duplicate)void origin.then(rect=>{if(applicable())cinemaRef.current?.collect(posterSource(card.image_url,416),rect,'watched_unrated');});
    void discovery.reload().catch(()=>{});void guided.reload().catch(()=>{});
   }catch{if(applicable())setRatingUncertain(true);}
   finally{axisLock.current=false;if(mounted.current)setAxisBusy(false);}
  }
  async function rateCard(card:Content,kind:'watched_liked'|'watched_disliked'){
   if(axisLock.current||ratingUncertain)return;axisLock.current=true;setAxisBusy(true);
   const scope=saveScope.current,owner=auth.profile?.id,origin=measureMotionRect(posterOrigin);
   const applicable=()=>mounted.current&&focused.current&&saveScope.current===scope&&authSession.getState().profile?.id===owner;
   try{
    if(!await decisionQueue.drain()||!applicable())return;
    const result=await confirmedRating(()=>api.post('/swipes',{content_id:card.id,swipe_type:'right',decision_kind:kind,expected_version:card.decision_version??0,request_id:newRequestId()}));
    if(!applicable())return;
    setRatingCard(undefined);setBrowsed(previous=>previous.includes(card.id)?previous:[...previous,card.id]);setLocalNotice('Giudizio aggiornato.');
    if(!result.duplicate)void origin.then(rect=>{if(applicable())cinemaRef.current?.collect(posterSource(card.image_url,416),rect,kind);});
    // Failed follow-up reads cannot turn a confirmed judgment into an uncertain write.
    void discovery.reload().catch(()=>{});void guided.reload().catch(()=>{});
   }catch{if(applicable())setRatingUncertain(true);}
   finally{axisLock.current=false;if(mounted.current)setAxisBusy(false);}
  }
  async function swipe(type: GestureChoice) {
    const current = item;
    if(optimistic){
      if(!current||actionsDisabled||!guided.session||!focused.current||optimisticSeen.current.has(current.id))return;
      if(type==='superlike'&&(discovery.config?.remaining_super_likes??0)<=queue.records.filter(r=>r.swipe_type==='superlike').length){setPremiumPrompt(true);return;}
      const scope=saveScope.current;const started=performance.now(),request_id=newRequestId();journey.interaction();recordUIEvent('gesture_accepted',{request_id,revision:discovery.state?.feed_revision});optimisticSeen.current.add(current.id);
      const previousTitles=matchBeforeSwipe(guided.session);
      if(previousTitles!==undefined){
        const interactions=matchInteractions.current;
        if(interactions.size>=64)interactions.delete(interactions.keys().next().value!);
        interactions.set(request_id,{scope,previousTitles});
      }
      const accepted=await decisionQueue.enqueue({request_id,content_id:current.id,session_id:guided.session.id,swipe_type:type,expected_version:current.decision_version??0,expected_catalog_updated_at:current.catalog_updated_at,title:current.title},guided.session.decision_count);
      if(!accepted){matchInteractions.current.delete(request_id);optimisticSeen.current.delete(current.id);return;}
      if(Platform.OS!=='web')void Haptics.selectionAsync().catch(()=>{});
      if(mounted.current&&focused.current&&scope===saveScope.current){deck.current?.confirm(current,type);recordUIEvent('decision_pending',{local_queue:queue.records.length+1});setDecisions(previous=>[...previous,{item:current,choice:type}]);requestAnimationFrame(()=>recordUIEvent('decision_feedback',{request_id,duration_ms:performance.now()-started}));}
      return;
    }
    if (!current || !focused.current || saveInFlight.current || actionLocked.current || unresolvedDecisions.current.has(current.id)
      || Date.now() - lastDecisionPress.current < DECISION_TAP_GUARD_MS) return;
    if (type === 'superlike' && discovery.config?.remaining_super_likes===0) {
      setPremiumPrompt(true);
      return;
    }
    // The ref closes the same-render double-click window before React updates.
    // Also absorb the second tap when the first response was nearly immediate.
    lastDecisionPress.current = Date.now();
    saveInFlight.current = true;
    setSavePending(true);
    unresolvedDecisions.current.add(current.id);
    const scope = saveScope.current;
    const canApply = () => mounted.current && focused.current && saveScope.current === scope;
    setSaveAttempt({ item: current, scope, phase: 'saving', message: 'Salvataggio in corso…' });
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(type === 'superlike' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
      if (type === 'superlike') {
        setTimeout(() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }, 180);
      }
    }

    let earlierWritePossible = false;
    let result: SwipeResult;
    try {
      // An explicit choice sends one decision. LONG_VIEW is an observation,
      // never a second taste/decision write preceding this request.
      result = await recordSwipe(current, type);
      assertDecisionSaved(result);
      // If this screen was abandoned, do not offer that stale card for another
      // send on return. A reload/re-read must reconcile it first.
      if (canApply()) unresolvedDecisions.current.delete(current.id);
    } catch (error) {
      const failure = decisionSaveFailure(error, earlierWritePossible);
      if (!failure.uncertain) unresolvedDecisions.current.delete(current.id);
      if (canApply()) setSaveAttempt({ item: current, scope, phase: failure.uncertain ? 'uncertain' : 'error', message: failure.message });
      return;
    } finally {
      saveInFlight.current = false;
      if (mounted.current) setSavePending(false);
    }

    // Responses for a category or screen that was abandoned never advance it.
    if (!canApply()) return;
    if(discovery.ready)discovery.updateSuperQuota(result.remaining_super_likes);
    const next = [...decisions, { item: current, choice: type }];
    setDecisions(next);
    setSaveAttempt(undefined);
    if (result.should_trigger_match) showMatchAnimation(current, result.match_type === 'SUPER_LIKE_MATCH' ? 'super' : 'like');
    // These reads follow a confirmed write; their failure must not label it unsaved.
    void client.invalidateQueries({ queryKey: ['decision-feed', category, session?.id, activeIntent?.id] }).catch(() => {});
  }

  const [matchReveal,setMatchReveal]=useState(false);
  const [checkingResult,setCheckingResult]=useState<string>(),[resultRecovery,setResultRecovery]=useState<string>();
  const attemptedResult=useRef<string>();
  const openedResult=useRef<string>(),openingResult=useRef<string>(),[revealScope,setRevealScope]=useState(''),[matchDeparture,setMatchDeparture]=useState<{item:Content;from:NonNullable<Awaited<ReturnType<typeof measureMotionRect>>>}>();
  useEffect(()=>{
    if(optimistic&&resultsOpen&&!showResults){
      cinemaRef.current?.cancel();
      setShowResults(false);
      setMatchReveal(false);
    }
  },[optimistic,resultsOpen,showResults]);
  const analyticsConsented=useSyncExternalStore(analyticsPreferences.subscribe,analyticsPreferences.getSnapshot,()=>false);
  // Foreground dwell is an observation, never proof of a persisted decision.
  useEffect(()=>{betaAnalytics.setSearch(guided.session?.search_id??guided.session?.id,guided.session?.readiness?.policy_version);},[analyticsConsented,guided.session?.search_id,guided.session?.id,guided.session?.readiness?.policy_version]);
  useEffect(()=>{if(guided.session?.readiness)betaAnalytics.observeReadiness(guided.session.readiness.ready,guided.session.readiness.missing_reasons);},[analyticsConsented,guided.session?.id,guided.session?.readiness?.ready,Array.isArray(guided.session?.readiness?.missing_reasons)?guided.session.readiness.missing_reasons.slice(0,6).join(','):'']);
  useEffect(()=>{if(entering||!analyticsConsented||!screenFocused||showResults||cardIsLoading||aiOpen||filtersOpen||ratingCard||heldAnalysis||!item)return;
    const visible=()=>Platform.OS==='web'?typeof document!=='undefined'&&!document.hidden:AppState.currentState==='active';
    if(!visible())return;const timer=setTimeout(()=>{if(visible())betaAnalytics.emit('card_viewed',{},'client_observed',resultScope+':'+item.id);},500);
    const cancel=()=>{if(!visible())clearTimeout(timer);},listener=AppState.addEventListener('change',cancel);if(Platform.OS==='web')document.addEventListener('visibilitychange',cancel);
    return()=>{clearTimeout(timer);listener.remove();if(Platform.OS==='web')document.removeEventListener('visibilitychange',cancel);};
  },[entering,analyticsConsented,screenFocused,showResults,cardIsLoading,aiOpen,filtersOpen,ratingCard,heldAnalysis,item?.id,resultScope]);
  const journey=useSearchJourney(auth.profile?.id,guided.session?.search_id??guided.session?.id,screenFocused,resultAvailable(guided.session,discovery.state?.feed_revision),showResults);
  const clarification=guided.session?.feed_revision===discovery.state?.feed_revision&&guided.session?.status==='ACTIVE'&&!guided.session.readiness?.ready?guided.session.readiness:undefined;
  const noCards=discovery.ready&&!item&&!cardIsLoading&&!discovery.error&&!discovery.pageError&&
    discovery.page?.next_offset===null&&['filters_too_restrictive','availability_not_verified'].includes(discovery.page?.empty_reason??'');
  const guidance=readinessGuidance(clarification,noCards);
  useEffect(()=>{
    if(params.tonight!=='1'||!screenFocused||!draftOwner||draftRestoredOwner!==draftOwner||
       firstSearch.current===draftOwner||!discovery.ready||discovery.loading||discovery.busy||discovery.chatRestoring)return;
    const message=draftLive.current.trim();
    if(message&&!aiOpen){setAiOpen(true);return;}
    firstSearch.current=draftOwner;
    router.setParams({tonight:undefined});
    if(message&&discovery.config?.ai_ready&&!discovery.pendingChat)void sendAiMessage(message,'auto');
  },[params.tonight,screenFocused,draftOwner,draftRestoredOwner,discovery.ready,discovery.loading,discovery.busy,
    discovery.chatRestoring,discovery.config?.ai_ready,discovery.pendingChat,aiOpen]);
  useEffect(()=>{clarificationTiming.reset();},[auth.profile?.id]);
  useEffect(()=>{if(clarification?.question&&clarification.question_axis&&discovery.state)clarificationTiming.offered(discovery.state.feed_revision,clarification.question_axis,clarification.informative_decisions??guided.session?.decision_count??0);},[clarification?.question,clarification?.question_axis,discovery.state?.feed_revision]);
  useEffect(()=>{const current=guided.session;if(!current||current.status!=='READY'||!resultAvailable(current,discovery.state?.feed_revision))return;
    if(current.status!=='READY')return;
    matchTiming.received(resultScope,current.feed_revision,current.decision_count,queue.lastReceipt?.guided_session?.id===current.id?queue.lastReceipt.request_id:undefined);clarificationTiming.ready(current.feed_revision,current.decision_count);
    if(showResults&&screenFocused){const frame=requestAnimationFrame(()=>matchTiming.presented(resultScope,current.feed_revision,current.decision_count));return()=>cancelAnimationFrame(frame);}
  },[resultScope,guided.session?.status,guided.session?.readiness?.ready,guided.session?.decision_count,discovery.state?.feed_revision,showResults,screenFocused]);

  const presentationBlocked=useRef(false);
  presentationBlocked.current=entering||aiOpen||filtersOpen||actionGuide||choicesOpen||!!ratingCard||!!heldAnalysis||!!reasonCard||discovery.busy;
  const receipt=queue.lastReceipt;
  const interaction=matchInteractions.current.get(receipt?.request_id);
  const autoMatch=canAnnounceMatch(guided.session,discovery.state?.feed_revision,receipt,interaction,saveScope.current);

  async function openResult(manual=false){
    const session=guided.session,scope=saveScope.current,owner=auth.profile?.id;
    if(!owner||!session||(manual?!currentResult&&!deferredResult:!autoMatch))return;
    const operationKey=`${resultScope}:${scope}`;
    const attemptKey=operationKey+':'+receipt?.request_id;
    if(openingResult.current===operationKey||(!manual&&(openedResult.current===resultScope||attemptedResult.current===attemptKey)))return;
    const applicable=()=>{
      const live=guidedLive.current.session,state=discoveryLive.current.state;
      const visible=Platform.OS==='web'?!document.hidden:AppState.currentState==='active';
      return mounted.current&&focused.current&&visible&&!presentationBlocked.current&&saveScope.current===scope
        &&authSession.getState().profile?.id===owner&&live?.id===session.id&&live.category===state?.intent.category
        &&live.feed_revision===state?.feed_revision
        &&(manual||canAnnounceMatch(live,state?.feed_revision,receipt,interaction,scope));
    };
    if(!applicable())return;
    if(!manual)attemptedResult.current=attemptKey;
    openingResult.current=operationKey;
    setCheckingResult(resultScope);
    try{
      if(!manual&&await matchWasDismissed(AsyncStorage,owner,session)){
        if(applicable())openedResult.current=resultScope;
        return;
      }
      if(!applicable())return;
      const verified=await guided.verifyPresentation(applicable,manual);
      if(!applicable())return;
      if(!verified){
        if(manual)setResultRecovery(resultScope);
        return;
      }
      if(verified.id!==session.id||verified.category!==discoveryLive.current.state?.intent.category)return;
      setResultRecovery(undefined);
      if(!resultAvailable(verified,discoveryLive.current.state?.feed_revision)){
        if(manual)setLocalNotice('Le proposte sono cambiate. Continua a esplorare.');
        return;
      }
      const fresh=canAnnounceMatch(verified,discoveryLive.current.state?.feed_revision,receipt,interaction,scope);
      if(!manual&&!fresh)return;
      const plan=fresh&&openedResult.current!==resultScope
        ?await prepareMatchPresentation(AsyncStorage,matchRevealKey(owner,verified),applicable)
        :{reveal:false};
      if(!plan||!applicable())return;
      const previous=item;
      openedResult.current=resultScope;
      setVisibleResultScope(resultScope);
      setMatchDeparture(undefined);
      setRevealScope(resultScope);
      setMatchReveal(plan.reveal);
      setShowResults(true);
      if(plan.reveal&&previous)observeDeparture(measureMotionRect(posterOrigin),applicable,from=>setMatchDeparture({item:previous,from}));
    }finally{
      if(openingResult.current===operationKey){
        openingResult.current=undefined;
        if(mounted.current)setCheckingResult(undefined);
      }
    }
  }
  useEffect(()=>{
    if(optimistic&&screenFocused&&!showResults&&checkingResult!==resultScope&&!presentationBlocked.current&&autoMatch)void openResult();
  },[entering,optimistic,screenFocused,showResults,aiOpen,actionGuide,filtersOpen,choicesOpen,ratingCard,heldAnalysis,reasonCard,discovery.busy,autoMatch,receipt?.request_id,resultScope,checkingResult]);
  const posterHeight=Math.floor(windowHeight*.62);
  const cardAreaHeight=Math.min(cardViewportHeight===undefined?posterHeight:Math.max(0,cardViewportHeight-16),posterHeight);
  const dockWidth=Math.max(320,posterWidthForHeight(cardAreaHeight)+56);
  const stage=item&&!showResults&&!cardIsLoading&&!isError&&!discovery.pageError?stageSize:undefined;
  const showNewSearch=!showResults&&chosenResult&&(currentResult||deferredResult)&&!!item;
  // Until layout is known, reserve the actions, Chat and any start-over button.
  const dockHeight=stageDockHeight??(showNewSearch?174:122);
  const openWatched=()=>{if(item&&!axisLock.current&&!actionsDisabled)setRatingCard(item);};
  const saveCurrent=()=>{if(item&&!cardBusy&&savedCard!==item.id)void bookmark(item);};
  const decisionActions=!showResults&&item?<DecisionActions saveState={vaultFeedback?.id===item.id?vaultFeedback.state:'idle'} saved={savedCard===item.id} disabled={cardBusy} gestureDisabled={actionsDisabled} onDiscard={()=>void swipe('left')} onInterest={()=>void swipe('right')} onSave={saveCurrent} onWatched={openWatched}/>:null;
  const firstCardHint=companionGuidance&&!!draftOwner&&guide?.owner===draftOwner&&!guide?.seen&&!!item&&!showResults;
  const chatInvitation=<ChatInvitation companion={companionGuidance&&chatCompanionEnabled}
   note={!companionGuidance||showResults?undefined:guidance?.message??(firstCardHint?'Tocca la card per aprire i dettagli.':undefined)}
   question={companionGuidance&&!showResults?guidance?.question:undefined} onPress={()=>setAiOpen(true)} match={!showResults&&(currentResult||deferredResult)?{
    chosen:chosenResult,disabled:guided.busy||discovery.busy||checkingResult===resultScope,onPress:()=>void openResult(true),
   }:undefined}/>;
  useEffect(()=>{
    if(entering||!screenFocused||!draftOwner||!firstCardHint||!item||cardIsLoading)return;
    const viewed=firstGuidedCard.current;
    if(viewed?.owner===draftOwner&&viewed.id!==item.id){
      setGuide({owner:draftOwner,seen:true});
      void AsyncStorage.setItem(actionGuideKey(draftOwner),'seen').catch(()=>{});
    }else if(viewed?.owner!==draftOwner)firstGuidedCard.current={owner:draftOwner,id:item.id};
  },[entering,screenFocused,draftOwner,firstCardHint,item?.id,cardIsLoading]);
  const busyStarting=entryStarting||discovery.busy;
  function closeFilters(){
    if(busyStarting)return;
    setFiltersOpen(false);
    setNewFilters(undefined);
  }
  const pendingPreviousChoices=queue.account!==draftOwner||queue.loading||queue.records.length>0;
  const canStartTonight=discovery.ready&&!discovery.loading&&!busyStarting&&!pendingPreviousChoices&&!discovery.pendingChat&&!discovery.chatRestoring&&!entryNeedsReload;
  const launchTonight=async(intent:DiscoveryIntent,openChat=false)=>{
    if(!canStartTonight||entryFlight.current)return false;
    entryFlight.current=true;
    setEntryStarting(true);
    try{
      const started=await discovery.startTonight(intent);
      if(authSession.getState().profile?.id!==draftOwner||authSession.revision!==auth.revision)return false;
      if(!started){setEntryNeedsReload(true);return false;}
      markEntered();
      setNewFilters(undefined);
      setFiltersOpen(false);
      if(openChat)setAiOpen(true);
      return true;
    }finally{
      entryFlight.current=false;
      setEntryStarting(false);
    }
  };
  const recoverEntry=async()=>{
    if(await discovery.reload())setEntryNeedsReload(false);
  };
  if(showWelcome)return <TonightEntry busy={busyStarting} canStart={canStartTonight} chatRecovery={!!discovery.pendingChat}
    notice={busyStarting?'Preparo la ricerca…':discovery.error||(pendingPreviousChoices&&!queue.loading?'C’è una scelta precedente da sincronizzare. Puoi riprendere la ricerca.':undefined)}
    reload={entryNeedsReload||!discovery.loading&&!!discovery.error?()=>void recoverEntry():undefined}
    onChat={()=>{if(discovery.pendingChat){markEntered();setAiOpen(true);}else void launchTonight(tonightIntent(normalizeCategory(category) as 'movie'|'tv'),true);}}
    onFilters={()=>{setNewFilters(tonightIntent(normalizeCategory(category) as 'movie'|'tv'));setFiltersOpen(true);}}
    onExplore={()=>void launchTonight(tonightIntent(normalizeCategory(category) as 'movie'|'tv',true))}
    onResume={markEntered}/>;

  const discoverHeader=<DiscoverHeader category={category} overlay={!!stage} onCategory={key=>resetSession(normalizeCategory(key))} onHelp={()=>setActionGuide(true)} onConfigure={discovery.state?()=>setFiltersOpen(true):undefined}/>;
  return (
    <SafeAreaView edges={['top','left','right']} style={styles.screen}>
      <View testID="feed-live-fix" style={{flex:1,minHeight:0,width:'100%',maxWidth:stage?530:440,alignSelf:'center'}}><View style={{flexShrink:0}}>
        {!stage&&discoverHeader}

        {discovery.error&&<View accessibilityRole="alert" style={styles.emptyBox}><Text style={styles.empty}>{discovery.error}</Text><Pressable accessibilityRole="button" onPress={()=>{void discovery.reload();}}><Text style={styles.empty}>Ricarica lo stato</Text></Pressable></View>}
        {!!params.category && !canonicalCategory(params.category) && <Text accessibilityLiveRegion="polite" style={styles.empty}>Questa categoria non è disponibile nella beta. Ti mostriamo Film.</Text>}
        {discovery.ready&&!optimistic&&<Text accessibilityRole="alert" style={styles.empty}>Non riesco ad avviare le decisioni. Puoi consultare il Profilo e riprovare il caricamento.</Text>}
        {sessionError && <Text accessibilityRole="alert" style={styles.empty}>Non riesco ad avviare la sessione. Ricarica la pagina per riprovare.</Text>}

        {saveMessage && (
          <View style={styles.saveNotice} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {savePending && <ActivityIndicator color={brand.colors.accent} />}
            <Text style={styles.saveNoticeText}>{saveMessage}</Text>
          </View>
        )}

      </View>
      <ScrollView testID="discover-card-area" showsVerticalScrollIndicator={false} scrollEnabled={!stage||stage.height>(cardViewportHeight??Infinity)-4} style={{flex:1,minHeight:0}} onLayout={event=>setCardViewportHeight(Math.floor(event.nativeEvent.layout.height))} contentContainerStyle={stage?styles.stageShell:styles.shell}>
        {cardIsLoading && !showResults && <View style={styles.center}><ActivityIndicator color={brand.colors.accent} /></View>}

        {showResults && (
          <View style={styles.resultsContent}>
            {(!optimistic||!topMatches.length)&&<Text style={mobile.title}>{optimistic?'Nessun candidato idoneo con questi criteri':topMatches.length===3?'Questi sono i tre da guardare.':'Servono più segnali.'}</Text>}
            {!optimistic&&topMatches.length < 3 && (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>Continuiamo a esplorare</Text>
                <Text style={styles.empty}>Non ci sono ancora abbastanza segnali per una selezione. Puoi continuare a esplorare.</Text>
              </View>
            )}
            {optimistic&&guided.session?.result_kind==='exploratory'&&<Text style={styles.empty}>Non hai espresso interessi positivi idonei. Queste sono proposte esplorative, non Like salvati.</Text>}
            {optimistic&&!topMatches.length&&<Text style={styles.empty}>Puoi ampliare i criteri nei filtri o avviare una nuova esplorazione. Non mostriamo un risultato inventato.</Text>}
            <MatchSelection vaultFeedback={vaultFeedback} traceKey={resultScope} onRevealComplete={()=>{const session=guidedLive.current.session,owner=authSession.getState().profile?.id;if(owner&&owner===auth.profile?.id&&session&&session.id===guided.session?.id&&session.feed_revision===discoveryLive.current.state?.feed_revision)void completeMatchPresentation(AsyncStorage,matchRevealKey(owner,session));}} key={resultScope} departure={revealScope===resultScope?matchDeparture:undefined} reveal={matchReveal&&revealScope===resultScope} items={topMatches} chosenId={guided.session?.chosen_content_id} exploratory={guided.session?.result_kind==='exploratory'} busy={guided.busy||axisBusy} canChoose={optimistic&&guided.session?.status!=='CHOSEN'&&!guided.choiceUncertain} onChoose={match=>void guided.finish(match.id)} onOpen={openAnalysis} onSave={match=>void bookmark(match)} onReason={showMatchReason}/>

            {guided.choiceError&&<View style={styles.emptyBox} accessibilityRole="alert">
              <Text style={styles.empty}>{guided.choiceError}</Text>
              {guided.choiceUncertain&&<QuietAction label="Verifica la scelta" onPress={()=>void guided.reload()}/>}
            </View>}
            <View style={styles.matchNext}>
              <MotionPressable accessibilityRole="button" style={styles.matchNextRow} contentStyle={styles.matchNextContent}
                onPress={()=>{if(guided.session?.status==='CHOSEN')void discovery.otherSuggestions();else {const current=guided.session,owner=auth.profile?.id;if(current&&owner)void dismissMatch(AsyncStorage,owner,current);setShowResults(false);}}}>
                <ChevronRight color={brand.colors.muted} size={17} aria-hidden/>
                <Text style={styles.matchNextLabel}>{guided.session?.status==='CHOSEN'?'Nuova esplorazione con questi criteri':'Continua a esplorare'}</Text>
              </MotionPressable>
              <MotionPressable accessibilityRole="button" style={styles.matchNextRow} contentStyle={styles.matchNextContent}
                onPress={()=>{setAiOpen(true);changeDraft('Vorrei cambiare direzione: ');}}>
                <MessageCircle color={brand.colors.muted} size={17} aria-hidden/>
                <Text style={styles.matchNextLabel}>Cambia direzione</Text>
              </MotionPressable>
              <MotionPressable accessibilityRole="button" style={styles.matchNextRow} contentStyle={styles.matchNextContent}
                onPress={()=>{if(discovery.ready&&discovery.state)void discovery.otherSuggestions();else resetSession();}}>
                <RotateCcw color={brand.colors.muted} size={17} aria-hidden/>
                <Text style={styles.matchNextLabel}>Altre proposte con questi criteri</Text>
              </MotionPressable>
            </View>
          </View>
        )}

          {!stage&&showNewSearch&&<Pressable accessibilityRole="button" disabled={discovery.busy} onPress={()=>void discovery.reset()} style={styles.secondaryAction}><Text style={styles.chatEntryText}>Nuova ricerca</Text></Pressable>}
          {!cardIsLoading && !showResults && item && (
            <View style={stage?[styles.fullPosterFrame,{width:stage.width}]:styles.posterFrame}>
              {stage&&<View pointerEvents="box-none" style={styles.stageHeader}>{discoverHeader}</View>}
              {isTransientFeedNotice(localNotice)&&<View pointerEvents="none" style={stage&&styles.stageNotice}><FeedConfirmation message={localNotice}/></View>}
              <Animated.View
                style={[
                  styles.cardStage,
                  stage&&{marginBottom:0},
                  {
                    opacity: cardOpacity,
                    transform: [{ scale: cardScale }, { translateY: cardLift }]
                  }
                ]}
              >
                <Animated.View testID="direction-card-transition" style={directionStyle}><SwipeDeck ref={deck} scope={`${auth.profile?.id}:${discovery.state?.feed_revision}`} cardId={item.id} nextItem={nextCard} enabled={optimistic||!!stage} disabled={actionsDisabled} availableHeight={cardAreaHeight} stage={stage}
                 onSave={stage&&!cardBusy&&savedCard!==item.id?saveCurrent:undefined} onWatched={stage&&!actionsDisabled?openWatched:undefined} onSwipe={swipe}>
                 <View ref={posterOrigin} collapsable={false}>
                  <ContentCard
                   stage={stage&&{...stage,dockHeight}}
                   platforms={discovery.config?.vocabulary.platforms} platformIds={discovery.state?.intent.platform_ids.length?discovery.state.intent.platform_ids:discovery.config?.preferred_platform_ids} availabilityModes={discovery.state?.intent.availability_modes} region={discovery.config?.region} availableHeight={cardAreaHeight}
                   blocked={cardBusy} depth item={item} reason={cardReasons[0]} diagnosticContext={{revision:discovery.state?.feed_revision??0,card_index:pool.findIndex(c=>c.id===item.id)}} onOpen={()=>openAnalysis(item)} />
                </View></SwipeDeck></Animated.View>
              </Animated.View>
              {stage&&<View pointerEvents="box-none" testID="discover-dock" style={styles.stageDock}
               onLayout={event=>setStageDockHeight(Math.ceil(event.nativeEvent.layout.height))}>
                {decisionActions}
                {chatInvitation}
                {showNewSearch&&<QuietAction compact label="Nuova ricerca" onPress={()=>void discovery.reset()}/>}
              </View>}
            </View>
          )}
        {!cardIsLoading && !showResults && isError && (
          <View style={styles.emptyBox} accessibilityRole="alert">
            <Text style={styles.emptyTitle}>Non riesco a caricare {categoryLabel(category)}</Text>
            <Text style={styles.empty}>Controlla la connessione e riprova. Non è possibile stabilire se il catalogo sia vuoto.</Text>
            <Pressable accessibilityRole="button" style={styles.primary} onPress={() => { void refetch(); }}><Text style={styles.primaryText}>Riprova</Text></Pressable>
          </View>
        )}
        {!cardIsLoading&&!showResults&&discovery.ready&&!discovery.loading&&!discovery.busy&&!discovery.error&&!item&&!discovery.pageError&&discovery.page?.next_offset!=null&&(
          <View style={styles.center} accessibilityLiveRegion="polite"><ActivityIndicator color={brand.colors.accent}/><Text style={styles.empty}>Carico altre proposte…</Text></View>
        )}
        {!showResults&&discovery.ready&&!!discovery.pageError&&(
          <View style={styles.emptyBox} accessibilityRole="alert"><Text style={styles.empty}>{discovery.pageError}</Text><Pressable accessibilityRole="button" style={styles.secondaryAction} disabled={discovery.pageLoading||discovery.busy||discovery.loading} onPress={()=>void discovery.more()}><Text style={styles.chatEntryText}>Riprova il caricamento</Text></Pressable></View>
        )}
        {!cardIsLoading && !isError && !discovery.error && !showResults && !item && (!discovery.ready||(!discovery.loading&&!discovery.busy&&!discovery.pageLoading&&!discovery.pageError&&discovery.page?.next_offset===null)) && (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>{noCards?'Nessun titolo con questi criteri':'Non ci sono altre card in questa ricerca'}</Text>
            <Text style={styles.empty}>{discovery.ready ? noCards?(discovery.page?.empty_reason==='availability_not_verified'?'Non ho trovato disponibilità verificata per i titoli che rispettano i tuoi criteri.':'Puoi cambiare un filtro e riprovare.'):'Hai esaurito le proposte di questa ricerca. Puoi avviarne una nuova senza cambiare il gusto.':`Non ci sono ${categoryLabel(category)} disponibili per te al momento.`}</Text>
            {discovery.ready&&['filters_too_restrictive','availability_not_verified'].includes(discovery.page?.empty_reason??'')
              ? <Pressable accessibilityRole="button" style={styles.primary} onPress={()=>setFiltersOpen(true)}><Text style={styles.primaryText}>Modifica filtri</Text></Pressable>
              : <Pressable accessibilityRole="button" style={styles.primary} onPress={()=>{if(discovery.ready)void discovery.reset();else void refetch();}}><Text style={styles.primaryText}>{discovery.ready?'Nuova ricerca':'Riprova'}</Text></Pressable>}
          </View>
        )}

      </ScrollView>
      {!guided.session&&guided.error&&<QuietAction label="Riprendi la ricerca" onPress={()=>void guided.reload()}/>}
      {!stage&&<View testID="discover-dock" style={[styles.dock,{maxWidth:dockWidth}]}>{decisionActions}{chatInvitation}</View>}
      {localNotice&&(showResults||!isTransientFeedNotice(localNotice)||!item)&&<Text accessibilityRole={isTransientFeedNotice(localNotice)?"text":"alert"} accessibilityLiveRegion="polite" style={{fontFamily:v.font,color:v.colors.muted,fontSize:12,paddingHorizontal:16,paddingBottom:4}}>{localNotice}</Text>}
      </View>

      {resultRecovery===resultScope&&screenFocused&&!showResults&&<Sheet title="Il Match non si apre" onClose={()=>setResultRecovery(undefined)}>
        <Text style={styles.empty}>Riprova ad aprirlo tra un momento.</Text>
        <QuietAction label="Riprova ad aprire il Match" disabled={checkingResult===resultScope} onPress={()=>void openResult(true)}/>
      </Sheet>}
      {actionGuide&&<Modal transparent animationType="none" onRequestClose={closeActionGuide}><View style={styles.aiBackdrop}><View style={[styles.premiumPanel,{width:Math.min(Math.max(240,windowWidth-40),420),alignSelf:'center',maxHeight:'92%',padding:24,gap:16}]}><ScrollView style={{flexShrink:1}} contentContainerStyle={{gap:16}}><Text style={styles.emptyTitle}>Le tue scelte</Text>{[{Icon:Heart,title:'Mi interessa',copy:'Ti ispira. Basta questo.'},{Icon:X,title:'Non ora',copy:'Non stasera. Nessun rancore.'},{Icon:Bookmark,title:'Salva',copy:'Nel Vault, per il tuo «poi lo guardo».'},{Icon:Eye,title:'Già visto',copy:'Puoi aggiungere un giudizio.'}].map(({Icon,title,copy})=><View key={title} style={{flexDirection:'row',alignItems:'center',gap:14}}><View style={{width:44,height:44,borderRadius:16,backgroundColor:brand.colors.raised,alignItems:'center',justifyContent:'center'}}>{title==='Salva'?<VaultSeal state='idle'/>:<Icon size={22} color={brand.colors.text}/>}</View><View style={{flex:1,gap:2}}><Text style={{fontFamily:brand.font,color:brand.colors.text,fontSize:16,fontWeight:'700'}}>{title}</Text><Text style={{fontFamily:brand.font,color:brand.colors.muted,fontSize:13,lineHeight:19}}>{copy}</Text></View></View>)}<Pressable accessibilityRole='button' style={[styles.primary,{marginTop:4}]} onPress={closeActionGuide}><Text style={styles.primaryText}>Ho capito</Text></Pressable></ScrollView></View></View></Modal>}
      {!!reasonCard&&<Modal transparent onRequestClose={()=>setReasonCard('')}><View style={styles.aiBackdrop}><View testID="match-reason-details" accessibilityViewIsModal style={[styles.premiumPanel,{maxHeight:'85%'}]}><Text accessibilityRole="header" style={styles.emptyTitle}>Perché per me?</Text><ScrollView style={{flexShrink:1}}><Text style={styles.empty}>{reasonCard}</Text></ScrollView><QuietAction label="Chiudi" onPress={()=>setReasonCard('')}/></View></View></Modal>}
      {ratingCard&&<Modal transparent animationType="none" onRequestClose={()=>setRatingCard(undefined)}>
       <View style={styles.aiBackdrop}>
        <MotionEntry kind="panel" duration={motion.content} style={styles.premiumPanel} accessibilityViewIsModal>
         <Text style={styles.emptyTitle}>{ratingCard.title}: già visto</Text>
         {ratingUncertain&&<>
          <Text accessibilityRole="alert" style={styles.empty}>Controlla in Guardati se il titolo e il giudizio sono presenti.</Text>
          <QuietAction label="Apri il Vault" onPress={()=>{setRatingCard(undefined);router.push('/tabs/favorites');}}/>
         </>}
         {!axisBusy&&(queue.error||queue.records.some(record=>record.phase==='uncertain'))&&
          <QuietAction compact label="Verifica la scelta precedente" onPress={()=>{setRatingCard(undefined);setChoicesOpen(true);}}/>}
         {(['watched_liked','watched_disliked'] as const).map(kind=>{
          const liked=kind==='watched_liked',color=liked?brand.colors.accent:brand.colors.discard;
          const Icon=liked?ThumbsUp:ThumbsDown;
          return <MotionPressable key={kind} accessibilityRole="button" disabled={axisBusy||ratingUncertain}
           style={[styles.primary,{borderWidth:1,borderColor:color,backgroundColor:brand.colors.raised}]}
           contentStyle={{gap:10}} onPress={()=>void rateCard(ratingCard,kind)}>
            <Icon size={22} color={color}/><Text style={styles.primaryText}>{liked?'Apprezzato':'Non apprezzato'}</Text>
          </MotionPressable>;
         })}
         <QuietAction label="Già visto, senza esprimere un giudizio" disabled={axisBusy||ratingUncertain} onPress={()=>void markSeen(ratingCard)}/>
         <QuietAction label="Annulla" disabled={axisBusy} onPress={()=>setRatingCard(undefined)}/>
        </MotionEntry>
       </View>
      </Modal>}
      {choicesOpen&&<Sheet title="Attività delle scelte" onClose={()=>setChoicesOpen(false)}><DecisionQueueActivity owner={auth.profile?.id} sessionId={guided.session?.id} onReview={id=>{setChoicesOpen(false);optimisticSeen.current.delete(id);setDecisions(previous=>previous.filter(entry=>entry.item.id!==id));setBrowsed(previous=>previous.filter(value=>value!==id));void discovery.reload();}}/></Sheet>}
      {aiOpen&&<DiscoveryChat onSaveContent={card=>void bookmark(card)} open={aiOpen} onClose={closeChat} draft={aiDraft} onDraft={changeDraft} onSend={()=>{void sendAiMessage();}} discovery={discovery} onCriteriaApplied={revealRevision} reference={chatContext?.title} referenceItem={chatContext} attachableItem={showResults?undefined:item} onAttachReference={()=>{if(item&&!aiLoading)setChatFocus({mode:'title',reference:item});}} question={guidance?.question} onGenreException={choice=>void sendAiMessage(genreExceptionMessages[choice],'auto')} onDecline={()=>void sendAiMessage('Rifiuto questa proposta')} onClearReference={()=>void changeChatFocus('auto')} onFocusChoice={mode=>{const q=[...(discovery.state?.conversation??[])].reverse().find(m=>m.role==='assistant')?.focus_question;if(q)void sendAiMessage(mode==='title'?'Simile a questo':'Nuova ricerca',mode,q.request_id);}}/>}
      {filtersOpen&&discovery.state&&discovery.config&&<Modal visible transparent animationType="none" onRequestClose={closeFilters}>
        <DiscoveryFilters intent={newFilters??discovery.state.intent} config={discovery.config} busy={busyStarting||!!newFilters&&!canStartTonight}
         closeDisabled={busyStarting} onClose={closeFilters}
         notice={discovery.error||(newFilters&&pendingPreviousChoices?'Attendi la conferma della scelta precedente prima di iniziare una nuova ricerca.':undefined)}
         onRecover={newFilters&&entryNeedsReload?()=>void recoverEntry():undefined}
         onHelp={newFilters?undefined:()=>{closeFilters();setActionGuide(true);}}
         onApply={async intent=>{if(newFilters)return launchTonight(intent);const applied=await applyResearchChange(()=>discovery.updateIntent(intent));if(applied)setFiltersOpen(false);return applied;}}
         onReset={newFilters?undefined:async()=>{const reset=await applyResearchChange(discovery.reset);if(reset)setFiltersOpen(false);return reset;}}/>
      </Modal>}
      {heldAnalysis&&<ContentDetails origin={!showResults&&heldAnalysis.id===item?.id?posterOrigin:undefined} saveState={vaultFeedback?.id===heldAnalysis.id?vaultFeedback.state:'idle'} item={heldAnalysis} reasons={analysis?.reasons} onSave={()=>void bookmark(heldAnalysis)} busy={axisBusy} saved={savedCard===heldAnalysis.id} onClose={()=>setAnalysis(undefined)}/>}
      <Modal visible={premiumPrompt} transparent animationType="fade" onRequestClose={() => setPremiumPrompt(false)}>
        <View style={styles.aiBackdrop}>
          <View style={styles.premiumPanel}>
            <Text style={styles.matchKickerSuper}>Super esauriti</Text>
            <Text style={styles.premiumTitle}>Hai raggiunto il limite giornaliero di nuovi Super.</Text>
            <Text style={styles.premiumCopy}>Il limite viene verificato dal server sul giorno UTC. I contenuti già salvati restano nel Vault.</Text>
            <Pressable style={styles.startDrift} onPress={() => setPremiumPrompt(false)}>
              <Text style={styles.startDriftText}>CONTINUA</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      {matchState && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.matchOverlay,
            matchState.kind === 'super' && styles.matchOverlaySuper,
            { opacity: matchOpacity, transform: [{ scale: matchScale }] }
          ]}
        >
          <Animated.View style={[styles.matchBloom, { opacity: matchGlow }]} />
          {matchState.kind === 'super' && (
            <>
              <Animated.View style={[styles.matchPulseOuter, { opacity: matchGlow }]} />
              <Animated.View style={[styles.matchPulseInner, { opacity: matchGlow }]} />
            </>
          )}
          <View style={[styles.matchPanel, matchState.kind === 'super' && styles.matchPanelSuper]}>
            <Text style={[styles.matchKicker, matchState.kind === 'super' && styles.matchKickerSuper]}>
              {matchState.kind === 'super' ? 'Rare emotional match' : 'AI signal reading'}
            </Text>
            <Text style={[styles.matchOverlayTitle, matchState.kind === 'super' && styles.matchOverlayTitleSuper]}>{matchState.title}</Text>
            <Text style={styles.matchOverlayCopy}>{matchState.copy}</Text>
            <View style={styles.particleRow}>
              <View style={styles.particle} />
              <View style={[styles.particle, styles.particleSoft]} />
              <View style={styles.particle} />
            </View>
          </View>
          </Animated.View>
      )}
      {resultTransition && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.resultTransition,
            { opacity: resultOpacity, transform: [{ scale: resultScale }] }
          ]}
        >
          <View style={styles.resultGlow} />
          <View style={styles.resultPanel}>
            <Text style={styles.resultKicker}>Sessione completata</Text>
            <Text style={styles.resultTitle}>La tua Top 3 e pronta.</Text>
            <Text style={styles.resultCopy}>GAAS ha letto i tuoi segnali e sta preparando le risposte.</Text>
          </View>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight:0, backgroundColor: brand.colors.background, paddingHorizontal: 0, paddingTop: 8 },
  futureCategories:{fontSize:14,lineHeight:20,color:ui.colors.muted,paddingHorizontal:16,paddingTop:8},
  textAction:{minHeight:44,justifyContent:'center'},
  secondaryAction:{minHeight:44,marginHorizontal:8,padding:12,borderWidth:1,borderColor:ui.colors.border,borderRadius:12,alignItems:'center'},
  resultMeta:{fontSize:14,lineHeight:21,color:ui.colors.muted},
  chatEntry:{minHeight:44,paddingHorizontal:12,gap:8,flexDirection:'row',alignItems:'center',borderRadius:12,backgroundColor:ui.colors.surface},
  chatEntryText:{fontSize:14,color:ui.colors.text},
  shell: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 6, paddingBottom: 4 },
  dock: { flexShrink:0,width:'100%',alignSelf:'center',paddingHorizontal:16,paddingTop:4,paddingBottom:4,gap:8,backgroundColor:brand.colors.background },
  posterFrame:{position:'relative',marginHorizontal:20},
  stageShell:{width:'100%',alignItems:'center',paddingTop:2,paddingBottom:2},
  fullPosterFrame:{position:'relative',alignSelf:'center'},
  stageHeader:{position:'absolute',top:3,left:0,right:0,zIndex:4},
  stageNotice:{position:'absolute',top:64,left:12,right:12,zIndex:3},
  stageDock:{position:'absolute',left:16,right:16,bottom:12,zIndex:4,gap:8},
  header: { alignItems: 'stretch', justifyContent: 'center', minHeight: 48, paddingHorizontal: 18 },
  headerCopy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  profileButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(214,255,63,0.62)',
    backgroundColor: '#1D222B'
  },
  profileImage: { width: '100%', height: '100%' },
  claim: {flex:1,color:ui.colors.text,fontSize:22,lineHeight:28,fontWeight:'700'},
  headerSpacer: { width: 42, height: 42 },
  categories: { gap: 5, paddingHorizontal: 18, paddingRight: 18 },
  category: {minHeight:44,
    height: 44,
    borderRadius: 15,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brand.colors.raised,
    borderWidth: 1,
    borderColor: brand.colors.border
  },
  categoryActive: { backgroundColor: ui.colors.accent, borderColor: brand.colors.accent },
  categoryText: {color:ui.colors.muted,fontSize:16,lineHeight:22,fontWeight:'600'},
  categoryTextActive: { color: brand.colors.background },
  center: { flex: 1, justifyContent: 'center' },
  saveNotice: { marginHorizontal: 18, padding: 10, gap: 8, flexDirection: 'row', alignItems: 'center', borderRadius: 10, backgroundColor: '#1D222B' },
  saveNoticeText: { flex: 1, color: brand.colors.text, fontSize: 13, lineHeight: 18, fontWeight: '700' },
  actionDisabled: { opacity: 0.45 },
  cardStage: {marginBottom:8,overflow:'visible'},
  cardActions: {flexDirection:'row',gap:8,paddingTop:12,paddingHorizontal:16,paddingBottom:8},
  cardAction: {flex:1,minHeight:48,padding:8,borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,backgroundColor:ui.colors.surface},
  cardActionText: {fontSize:14,lineHeight:20,color:ui.colors.text,flexShrink:1},
  cardActionPrimary: {flex:1,minHeight:48,padding:8,borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,backgroundColor:ui.colors.accent},
  cardActionPrimaryText: {fontSize:14,lineHeight:20,color:ui.colors.onAccent,flexShrink:1},
  intentBox: {
    marginHorizontal: 18,
    gap: 7,
    padding: 9,
    borderRadius: 24,
    backgroundColor: 'rgba(29,34,43,0.78)',
    borderWidth: 1,
    borderColor: brand.colors.border
  },
  intentBoxActive: {
    borderColor: 'rgba(214,255,63,0.34)',
    backgroundColor: 'rgba(29,34,43,0.92)'
  },
  intentPulse: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: ui.colors.accent,
    shadowColor: brand.colors.accent,
    shadowOpacity: 0.8,
    shadowRadius: 12
  },
  intentClear: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.06)' },
  intentClearText: { color: brand.colors.muted, fontSize: 11, fontWeight: '900' },
  intentInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  intentInput: {
    flex: 1,
    minHeight: 34,
    color: brand.colors.text,
    fontSize: 13,
    fontWeight: '800',
    paddingHorizontal: 4,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: 'transparent'
  },
  intentButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ui.colors.accent
  },
  intentFeedback: { color: brand.colors.muted, fontSize: 11, lineHeight: 15, fontWeight: '700', paddingHorizontal: 22, paddingBottom: 3 },
  intentSignals: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  intentChip: {
    color: brand.colors.accent,
    fontSize: 11,
    fontWeight: '900',
    borderRadius: 999,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 4,
    backgroundColor: 'rgba(214,255,63,0.10)'
  },
  emptyBox: {
    minHeight: 330,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: brand.colors.border,
    borderRadius: 8,
    backgroundColor: brand.colors.surface,
    padding: 24
  },
  emptyTitle: { color: brand.colors.text, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  empty: {color:ui.colors.muted,fontSize:14,lineHeight:21,textAlign:'left'},
  primary: {minHeight:48,padding:12,borderRadius:12,backgroundColor:ui.colors.accent,alignItems:'center',justifyContent:'center'},
  primaryText: {fontSize:16,lineHeight:24,color:ui.colors.onAccent,fontWeight:'700'},
  resultsContent:{gap:16,paddingHorizontal:14,paddingTop:6,paddingBottom:16},
  matchNext:{backgroundColor:brand.colors.surface,borderRadius:18,borderWidth:1,borderColor:brand.colors.subtleBorder,paddingVertical:3,paddingHorizontal:6},
  matchNextRow:{minHeight:44,justifyContent:'center',paddingHorizontal:10,paddingVertical:6,borderRadius:14},
  matchNextContent:{justifyContent:'flex-start',gap:10},
  matchNextLabel:{flexShrink:1,color:brand.colors.text,fontSize:14,lineHeight:20,fontWeight:'600'},
  resultsKicker: {color:ui.colors.accent,fontSize:14,lineHeight:21,fontWeight:'600'},
  resultsTitle: { color: brand.colors.text, fontSize: 26, lineHeight: 32, fontWeight: '900', letterSpacing: 0, marginBottom: 4 },
  matchCard: { gap: 10, padding: 14, borderRadius: 8, backgroundColor: brand.colors.surface, borderWidth: 1, borderColor: brand.colors.border },
  matchCardPrimary: { backgroundColor: ui.colors.surface, borderColor: brand.colors.accent },
  matchHeader: { flexDirection: 'row', gap: 12 },
  matchImage: {width:76,height:110,borderRadius:10,backgroundColor:ui.colors.surface},
  matchInfo: { flex: 1, gap: 6, justifyContent: 'center' },
  matchTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rank: { color: ui.colors.muted, fontSize: 14, fontWeight: '600' },
  confidence: { color: ui.colors.muted, fontSize: 11, fontWeight: '900' },
  score: { color: brand.colors.background, backgroundColor: '#E8E6DF', overflow: 'hidden', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, fontWeight: '900' },
  scorePrimary: { color: brand.colors.text, backgroundColor: brand.colors.background },
  matchTitle: { color: brand.colors.text, fontSize: 20, lineHeight: 24, fontWeight: '900' },
  matchTitlePrimary: {color:ui.colors.text,fontSize:22,lineHeight:28,fontWeight:'700'},
  matchReason: {color:ui.colors.muted,fontSize:14,lineHeight:21},
  matchReasonPrimary: {color:ui.colors.muted},
  signalRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  signal: { color: brand.colors.text, fontSize: 14, fontWeight: '600', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  signalPrimary: { color: ui.colors.text, borderColor: 'rgba(15,17,21,0.24)' },
  platformRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  platform: { color: brand.colors.muted, fontSize: 14, fontWeight: '500', backgroundColor: '#1D222B', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, overflow: 'hidden' },
  platformPrimary: { color: ui.colors.text, backgroundColor: 'rgba(15,17,21,0.12)' },
  matchButton: {minHeight:48,padding:12,borderRadius:12,backgroundColor:ui.colors.accent,alignItems:'center',justifyContent:'center'},
  matchButtonPrimary: {backgroundColor:ui.colors.accent},
  matchButtonText: { color: ui.colors.onAccent, fontSize: 16, fontWeight: '700' },
  matchButtonTextPrimary: {color:ui.colors.onAccent},
  analysisOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(15,17,21,0.72)'
  },
  analysisPanel: {
    width: '100%',
    maxWidth: 440,
    gap: 10,
    padding: 18,
    borderRadius: 14,
    backgroundColor: 'rgba(29,34,43,0.96)',
    borderWidth: 1,
    borderColor: 'rgba(214,255,63,0.18)'
  },
  analysisKicker: { color: brand.colors.accent, fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  analysisTitle: { color: brand.colors.text, fontSize: 28, lineHeight: 31, fontWeight: '900' },
  analysisCopy: { color: brand.colors.muted, fontSize: 14, lineHeight: 20, fontWeight: '800' },
  analysisTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  analysisTag: {
    color: brand.colors.accent,
    fontSize: 11,
    fontWeight: '900',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: 'rgba(214,255,63,0.10)'
  },
  matchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(15,17,21,0.46)'
  },
  matchOverlaySuper: { backgroundColor: 'rgba(15,17,21,0.72)' },
  matchBloom: {
    position: 'absolute',
    width: 390,
    height: 390,
    borderRadius: 195,
    backgroundColor: 'rgba(214,255,63,0.12)'
  },
  matchPulseOuter: {
    position: 'absolute',
    width: 430,
    height: 430,
    borderRadius: 215,
    borderWidth: 1,
    borderColor: 'rgba(214,255,63,0.16)'
  },
  matchPulseInner: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 1,
    borderColor: 'rgba(232,230,223,0.14)'
  },
  matchPanel: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderRadius: 18,
    backgroundColor: 'rgba(29,34,43,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)'
  },
  matchPanelSuper: {
    maxWidth: 410,
    paddingVertical: 26,
    backgroundColor: 'rgba(24,28,36,0.86)',
    borderColor: 'rgba(214,255,63,0.26)'
  },
  matchKicker: { color: '#AAB4C3', fontSize: 10, letterSpacing: 0.6, fontWeight: '900', textTransform: 'uppercase' },
  matchKickerSuper: { color: brand.colors.accent },
  matchOverlayTitle: { color: brand.colors.text, fontSize: 25, lineHeight: 30, fontWeight: '900', textAlign: 'center' },
  matchOverlayTitleSuper: { color: brand.colors.accent, fontSize: 30, lineHeight: 36 },
  matchOverlayCopy: { color: brand.colors.muted, fontSize: 13, lineHeight: 19, fontWeight: '800', textAlign: 'center' },
  particleRow: { flexDirection: 'row', gap: 10, paddingTop: 4 },
  particle: { width: 38, height: 1, borderRadius: 1, backgroundColor: 'rgba(214,255,63,0.42)' },
  particleSoft: { width: 78, backgroundColor: 'rgba(232,230,223,0.26)' },
  aiFloatingWrap: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 96,
    alignItems: 'center'
  },
  resultTransition: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(15,17,21,0.72)'
  },
  resultGlow: {
    position: 'absolute',
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: 'rgba(214,255,63,0.10)'
  },
  resultPanel: {
    width: '100%',
    maxWidth: 390,
    gap: 8,
    padding: 20,
    borderRadius: 18,
    alignItems: 'center',
    backgroundColor: 'rgba(24,28,36,0.86)',
    borderWidth: 1,
    borderColor: 'rgba(214,255,63,0.20)'
  },
  resultKicker: { color: '#AAB4C3', fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  resultTitle: { color: brand.colors.accent, fontSize: 28, lineHeight: 33, fontWeight: '900', textAlign: 'center' },
  resultCopy: { color: brand.colors.muted, fontSize: 13, lineHeight: 18, fontWeight: '800', textAlign: 'center' },
  aiFloatingPill: {
    width: '100%',
    maxWidth: 520,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 30,
    backgroundColor: 'rgba(29,34,43,0.76)',
    borderWidth: 1,
    borderColor: 'rgba(232,230,223,0.13)',
    shadowColor: brand.colors.accent,
    shadowOpacity: 0.10,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 16 }
  },
  aiFloatingText: { flex: 1, color: brand.colors.text, fontSize: 14, fontWeight: '900' },
  aiBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15,17,21,0.74)'
  },
  aiSheetTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  aiKicker: { color: brand.colors.accent, fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  aiTitle: { color: brand.colors.text, fontSize: 27, lineHeight: 31, fontWeight: '900', marginTop: 3 },
  aiClose: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1D222B',
    borderWidth: 1,
    borderColor: brand.colors.border
  },
  aiMessages: { maxHeight: 360 },
  aiMessagesContent: { gap: 9, paddingVertical: 4 },
  aiIntro: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(214,255,63,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(214,255,63,0.16)'
  },
  aiIntroText: { color: brand.colors.muted, fontSize: 13, lineHeight: 18, fontWeight: '800' },
  chatBubble: {
    alignSelf: 'flex-start',
    maxWidth: '86%',
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: '#1D222B'
  },
  chatBubbleUser: { alignSelf: 'flex-end', backgroundColor: ui.colors.accent },
  chatText: { color: brand.colors.text, fontSize: 13, lineHeight: 18, fontWeight: '800' },
  chatTextUser: { color: brand.colors.background },
  questionChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: brand.colors.border
  },
  questionText: { color: brand.colors.text, fontSize: 12, fontWeight: '900' },
  aiSummary: { color: brand.colors.accent, fontSize: 13, lineHeight: 18, fontWeight: '900', paddingTop: 4 },
  aiComposer: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingLeft: 14,
    paddingRight: 6,
    borderRadius: 26,
    backgroundColor: brand.colors.background,
    borderWidth: 1,
    borderColor: brand.colors.border
  },
  aiInput: { flex: 1, maxHeight: 88, color: brand.colors.text, fontSize: 14, lineHeight: 18, fontWeight: '800', paddingVertical: 10 },
  aiSend: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ui.colors.accent
  },
  startDrift: {
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ui.colors.accent
  },
  startDriftText: { color: brand.colors.background, fontSize: 13, fontWeight: '900' },
  premiumPanel: {
    marginHorizontal: 22,
    gap: 12,
    padding: 20,
    borderRadius: 18,
    backgroundColor: brand.colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(214,255,63,0.22)'
  },
  premiumTitle: { color: brand.colors.text, fontSize: 28, lineHeight: 32, fontWeight: '900' },
  premiumCopy: { color: brand.colors.muted, fontSize: 14, lineHeight: 20, fontWeight: '800' }
});
