import { useCallback, useEffect, useState } from 'react';
import type { Language } from './types';
import { bookingLabels, languageNames } from './bookingLabels';

type ApiPreflight = {
  geminiConfigured: boolean; sarvamConfigured: boolean; sttProvider: string; ttsProvider: string;
  speaker: string; ttsModel: string; cachedClipCount: number; cacheManifestAvailable: boolean;
  airportCount: number; inventoryCoverage: { coveragePercent: number; days: number; routeDays: number; coveredRouteDays: number };
};
type BuildInfo = { version: string; commit: string; builtAt: string; mode?: string };
type Check = { name: string; ok: boolean | null; detail: string };

const copy: Record<Language, { title:string; refresh:string; ready:string; pending:string; pass:string; fail:string; checks:string; mic:string; network:string; backend:string; gemini:string; speech:string; cache:string; data:string; speaker:string; configured:string; missing:string; permission:string; prompt:string; model:string; airports:string }> = {
  en:{title:'Demo preflight',refresh:'Run checks again',ready:'Check this device before the demo.',pending:'Checking…',pass:'Ready',fail:'Needs attention',checks:'Checks',mic:'Microphone',network:'Network',backend:'Backend API',gemini:'Gemini credentials',speech:'Speech providers',cache:'Offline audio cache',data:'Simulated schedule coverage',speaker:'Voice profile',configured:'Configured; live API response is not tested here.',missing:'Not configured. The browser/local fallback is available.',permission:'Permission state',prompt:'No permission request sent yet.',model:'Model',airports:'airports; coverage'},
  hi:{title:'डेमो तैयारी',refresh:'फिर जाँचें',ready:'डेमो से पहले इस डिवाइस की जाँच करें।',pending:'जाँच हो रही है…',pass:'तैयार',fail:'ध्यान दें',checks:'जाँच',mic:'माइक्रोफ़ोन',network:'नेटवर्क',backend:'बैकएंड API',gemini:'Gemini कुंजी',speech:'आवाज़ सेवाएँ',cache:'ऑफ़लाइन ऑडियो कैश',data:'सिम्युलेटेड शेड्यूल कवरेज',speaker:'आवाज़ प्रोफ़ाइल',configured:'सेट है; यहाँ लाइव API उत्तर की जाँच नहीं हुई।',missing:'सेट नहीं है। ब्राउज़र/स्थानीय विकल्प उपलब्ध है।',permission:'अनुमति स्थिति',prompt:'अभी अनुमति नहीं माँगी गई।',model:'मॉडल',airports:'हवाई अड्डे; कवरेज'},
  bn:{title:'ডেমো প্রস্তুতি',refresh:'আবার পরীক্ষা করুন',ready:'ডেমোর আগে এই ডিভাইস পরীক্ষা করুন।',pending:'পরীক্ষা চলছে…',pass:'প্রস্তুত',fail:'মনোযোগ দরকার',checks:'পরীক্ষা',mic:'মাইক্রোফোন',network:'নেটওয়ার্ক',backend:'ব্যাকএন্ড API',gemini:'Gemini কী',speech:'ভয়েস পরিষেবা',cache:'অফলাইন অডিও ক্যাশে',data:'সিমুলেটেড সময়সূচি কভারেজ',speaker:'ভয়েস প্রোফাইল',configured:'কনফিগার করা; এখানে লাইভ API উত্তর পরীক্ষা হয়নি।',missing:'কনফিগার করা নেই। ব্রাউজার/স্থানীয় বিকল্প আছে।',permission:'অনুমতির অবস্থা',prompt:'এখনও অনুমতি চাওয়া হয়নি।',model:'মডেল',airports:'বিমানবন্দর; কভারেজ'},
  ta:{title:'டெமோ முன் சரிபார்ப்பு',refresh:'மீண்டும் சரிபார்',ready:'டெமோவுக்கு முன் இந்தச் சாதனத்தைச் சரிபார்க்கவும்.',pending:'சரிபார்க்கிறது…',pass:'தயார்',fail:'கவனம் தேவை',checks:'சோதனைகள்',mic:'ஒலிவாங்கி',network:'இணையம்',backend:'Backend API',gemini:'Gemini விசை',speech:'குரல் சேவைகள்',cache:'ஆஃப்லைன் ஒலி கேச்',data:'மாதிரி அட்டவணை கவரேஜ்',speaker:'குரல் சுயவிவரம்',configured:'அமைக்கப்பட்டுள்ளது; நேரடி API பதில் இங்கு சோதிக்கப்படவில்லை.',missing:'அமைக்கப்படவில்லை. உலாவி/உள்ளூர் மாற்று உள்ளது.',permission:'அனுமதி நிலை',prompt:'இன்னும் அனுமதி கேட்கப்படவில்லை.',model:'மாதிரி',airports:'விமான நிலையங்கள்; கவரேஜ்'},
  te:{title:'డెమో ముందస్తు తనిఖీ',refresh:'మళ్లీ తనిఖీ చేయండి',ready:'డెమోకు ముందు ఈ పరికరాన్ని తనిఖీ చేయండి.',pending:'తనిఖీ చేస్తోంది…',pass:'సిద్ధం',fail:'శ్రద్ధ అవసరం',checks:'తనిఖీలు',mic:'మైక్రోఫోన్',network:'నెట్‌వర్క్',backend:'Backend API',gemini:'Gemini కీ',speech:'వాయిస్ సేవలు',cache:'ఆఫ్‌లైన్ ఆడియో క్యాష్',data:'సిమ్యులేటెడ్ షెడ్యూల్ కవరేజ్',speaker:'వాయిస్ ప్రొఫైల్',configured:'కాన్ఫిగర్ అయింది; ప్రత్యక్ష API స్పందన ఇక్కడ పరీక్షించలేదు.',missing:'కాన్ఫిగర్ కాలేదు. బ్రౌజర్/లోకల్ ప్రత్యామ్నాయం ఉంది.',permission:'అనుమతి స్థితి',prompt:'ఇంకా అనుమతి అడగలేదు.',model:'మోడల్',airports:'విమానాశ్రయాలు; కవరేజ్'}
};

export default function Preflight(){
  const [buildInfo,setBuildInfo]=useState<BuildInfo>();
  const [language,setLanguage]=useState<Language>(()=>{
    const stored=localStorage.getItem('vy-language');
    return stored&&Object.prototype.hasOwnProperty.call(languageNames,stored)?stored as Language:'en';
  });
  const [data,setData]=useState<ApiPreflight>();
  const [permission,setPermission]=useState('unknown');
  const [online,setOnline]=useState(navigator.onLine);
  const [backend,setBackend]=useState(false);
  const [loading,setLoading]=useState(true);
  const labels=copy[language];
  const refresh=useCallback(async()=>{
    setLoading(true);setOnline(navigator.onLine);
    try{const response=await fetch('/api/preflight');if(!response.ok)throw Error();setData(await response.json());setBackend(true);}catch{setBackend(false);setData(undefined);}
    try{const result=await navigator.permissions?.query({name:'microphone' as PermissionName});setPermission(result?.state??'unknown');}catch{setPermission('unsupported');}
    setLoading(false);
  },[]);
  useEffect(()=>{void refresh();fetch('/api/version',{cache:'no-store'}).then(response=>response.ok?response.json():undefined).then(info=>{if(info)setBuildInfo(info);}).catch(()=>{});},[refresh]);
  const checks:Check[]=[
    {name:labels.network,ok:online,detail:online?labels.pass:labels.fail},
    {name:labels.backend,ok:backend,detail:backend?labels.pass:labels.fail},
    {name:labels.mic,ok:permission==='granted'||permission==='prompt',detail:`${labels.permission}: ${permission}. ${permission==='prompt'?labels.prompt:''}`},
    {name:labels.gemini,ok:data?.geminiConfigured??null,detail:data?.geminiConfigured?labels.configured:labels.missing},
    {name:labels.speech,ok:data?data.sarvamConfigured:true,detail:data?`STT: ${data.sttProvider}; TTS: ${data.ttsProvider}`:labels.fail},
    {name:labels.cache,ok:data?data.cacheManifestAvailable&&data.cachedClipCount>0:false,detail:data?`${data.cachedClipCount} clips; manifest ${data.cacheManifestAvailable?'ready':'missing'}`:labels.fail},
    {name:labels.data,ok:data?data.inventoryCoverage.coveragePercent>=90:false,detail:data?`${data.airportCount} ${labels.airports} ${data.inventoryCoverage.coveragePercent}% (${data.inventoryCoverage.coveredRouteDays}/${data.inventoryCoverage.routeDays}, ${data.inventoryCoverage.days} days)`:labels.fail},
    {name:labels.speaker,ok:Boolean(data?.speaker&&data.ttsModel),detail:data?`${data.speaker} · ${labels.model}: ${data.ttsModel}`:labels.fail}
  ];
  return <main className="app preflight-page" lang={language}>
    <header className="topbar"><a className="brand" href="/">VoiceYatra</a><select aria-label="Language" value={language} onChange={event=>setLanguage(event.target.value as Language)}>{Object.entries(languageNames).map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></header>
    <section className="confirm-card preflight-card"><h1>{labels.title}</h1><p>{labels.ready}</p><p className="build-stamp" data-testid="build-stamp">Build {buildInfo?`${buildInfo.mode??'unknown'} · v${buildInfo.version} · ${buildInfo.commit} · ${buildInfo.builtAt}`:'identity unavailable'}</p><button className="confirm-button" onClick={()=>void refresh()} disabled={loading}>{loading?labels.pending:labels.refresh}</button><h2>{labels.checks}</h2>
      <ul>{checks.map(check=><li key={check.name}><span aria-label={check.ok===false?labels.fail:check.ok===true?labels.pass:labels.pending}>{check.ok===false?'●':check.ok===true?'✓':'…'}</span><div><strong>{check.name}</strong><small>{check.detail}</small></div></li>)}</ul>
      <a href="/">VoiceYatra</a>
    </section>
  </main>;
}
