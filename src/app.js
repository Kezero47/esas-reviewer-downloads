import {portrait,presetIds} from './profile-avatars.js';
import {awaitingReview,ownerInventoryView,ownerQuestionView} from './owner-inventory.js';
import {formulasForQuestion,formulaToggle,formulaPanel} from './formula-cards.js';
import {terminologyView} from './study-terminology.js';
import {ACTIVATION_KINDS,activationKind,activationStatus,activationRows} from './activation-code-ui.js';
import {matchingQuestions,searchQuestions,historyEntries,comparableAttempts} from './study-search.js';
import {loadReviewedExplanations,reviewedExplanation} from './reviewed-explanations.js';
import {parseStudyBackup,restoreStudyBackup,examStorageAdapter,MAX_BACKUP_BYTES} from './study-backup.js';
import {createFocusManager} from './accessibility.js';
import {studyCoach} from './study-coach.js';
import {recommendedTopics} from './study-recommendations.js';
import {appZoomControls,appZoomSettings,installAppZoom} from './app-zoom.js';
import {createStudyStore,STUDY_KEYS} from './study-store.js';
import {snapshotAttempt,scoreAttempt} from './attempt-integrity.js';
import {installFloatingCalculator,positionFloatingCalculator} from './floating-calculator.js';
import {studyOverview,navigationSection} from './study-overview.js';
import {spreadItems,examBuilderView,mixValues,refreshExamMix} from './exam-builder-ui.js';
import {unusedExamPool,editExamDetails,normalizeExamPath,examFolderPath,examParentPath,sameExamPath,readExamFolders,saveExamFolders,addExamFolder,nextExamSet,selectManualExamQuestions,createSiblingExam} from './exam-workspace.js';
import {readNotifications,addNotification,activationEvent,messageThreads,seenThrough} from './app-notifications.js';
import {questionMediaHtml,loadExamDiagrams,questionDiagram} from './question-media.js';
import {questionMinutes,quizDeadline,quizRemainingMs,quizExpired,countdown} from './quiz-timer.js';
import {STUDY_SPACES,studySpaceFor,savedStudySpace} from './study-spaces.js';
import {appearance,applyAppearance} from './personalization.js';
import {createExamSets,examFilename,readExamLibrary,saveExamLibrary,examItemKey} from './exam-library.js';
import {examLibraryView,examPreviewView} from './exam-library-ui.js';
import {uiIcon} from './ui-icons.js';
import {installWebBridge} from './web-account.js';
installWebBridge();
import {buildSourceTree,folderSourceIds,normalizeSourceOrganization} from './source-tree.js';
import {quizSelectionPool,quizPreferences,renameSavedQuiz,savedQuizName,quizId,migrateQuizLibrary,saveLibrarySession,wrongAnswerIds,createWrongAnswerRetry,createExamRetry} from './quiz-library.js';
import {quizRowsView,savedQuizExclusionView,savedQuizLibraryView} from './quiz-library-ui.js';
import {EXAM_PRICE,EXAM_PRODUCT,DOCX_MIME,createExamDocx,examQuestions,sourceQuestionFolders} from './printable-exam.js';
import {paymentReviewState,pendingManualPayments,newPendingPayments} from './subscription-ui.js';
import {paymentPanel,facebookActivationPanel} from './payment-panel.js';
import {subjects,questionBank,playableQuestions,sourceRegistry,initialSubmissions,setPublishedQuestions,setResourceCatalog} from './data.js';
import {createResourceCatalogClient,deferredResourceCatalog} from './resource-catalog.js';
import {calculatorView,initCalculator,calculatorSnapshot,restoreCalculator,pressCalculatorKey,calculatorControl,runCalculatorOperation,clearCalculatorData,calculatorTouch,calculatorChooseEquation,calculatorSelectMode} from './calculator-ui.js';
import {evaluateExpression,formatted} from './calc-engine.js';
import {quizMixLimits,MIX_TYPES,createQuizSelection,displayedAnswerLetter,displayedChoiceText,filterQuizQuestions,normalizeSelectedSources,normalizeSelectedSubjects,pendingPracticeAnswer,practiceChoiceState,usesPracticeDoubleTap,reconcileSelectedSources,scoreQuiz,isScorableQuestion,sourceIdsForSubjects,uniqueQuizQuestions} from './quiz-engine.js';
import {compareRankEntries,createRankedSelection,migrateRankProgress,normalizeQuizCount,rankSummary,recordRankedAttempt} from './ranked-quiz-engine.js';
import {CONTENT_STATUSES,blankManagedQuestion,filterManagedQuestions,managedFolders,slug,upsertManagedQuestion,validateManagedQuestion} from './content-manager.js';
import {signOutMode} from './auth-flow.js';
import {accessLabel,accessibleQuestions,filterUsers,hasFullAccess,hasPremiumAccess} from './access-policy.js';

import {dcSubject,withDcPreview} from './dc-preview.js';
subjects.push(dcSubject);
setResourceCatalog(withDcPreview({questions:questionBank,sources:sourceRegistry}));
let questionIndex=new Map(questionBank.map(q=>[q.id,q])),sourceIndex=new Map(sourceRegistry.map(s=>[s.id,s]));
function refreshBankIndexes(){loadReviewedExplanations(questionBank);questionIndex=new Map(questionBank.map(q=>[q.id,q]));sourceIndex=new Map(sourceRegistry.map(s=>[s.id,s]));}
const root=document.querySelector('#app');
const focusManager=createFocusManager(document);
loadReviewedExplanations(questionBank);
const publicConfig=window.ESAS_PUBLIC_CONFIG||{apkDownloadUrl:'./downloads/ESAS-Reviewer-v2.13.0.apk',apkVersion:'Version 2.13.0',minimumAndroid:'Android 8.0 or newer'};
const studyStore=createStudyStore(localStorage,globalThis.indexedDB,failed=>{
  if(failed||document.querySelector('.storage-warning'))render();
  else if(!studyStore.status().saving){
    const status=document.querySelector('[data-study-save-status]');
    if(status)status.textContent=quizSaveStatus(state.session);
  }
});
function afterStudySave(saved, finish){
  const uid=state.nativeUid;
  const finishForAccount=value=>{if(state.nativeUid===uid&&!studyAuthLoad)finish(value);};
  return saved?.then ? saved.then(finishForAccount) : finishForAccount(saved);
}
let studyAuthLoad=null;

const examStorage=()=>examStorageAdapter(studyStore,localStorage,state.nativeUid);
let draftTimer=null;
const get=(key,fallback)=>{if(STUDY_KEYS.has(key))return studyStore.get(key,fallback);try{const x=localStorage.getItem('esas.'+key);return x?JSON.parse(x):fallback}catch{return fallback}};
const put=(key,value)=>{if(STUDY_KEYS.has(key))return studyStore.update({[key]:value});try{localStorage.setItem('esas.'+key,JSON.stringify(value));return true}catch{return false}};
const quizPreferencesKey=()=>`quizPreferences.${state.nativeUid||'guest'}`;
function updateQuizPreferences(patch){state.quizPreferences=quizPreferences({...state.quizPreferences,...patch});put(quizPreferencesKey(),state.quizPreferences);}
// Temporarily hide explanations while retaining the reviewed content.
const SHOW_QUESTION_EXPLANATIONS=false;
const sourceNote=q=>[q.sourceNote,/inconsistency|discrepancy/i.test(q.reviewReason||'')?q.reviewReason:''].filter(Boolean).join(' ');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state={page:get('seen',false)?'home':'welcome',theme:get('theme','dark'),profile:get('profile',{name:'Guest',role:'guest'}),profileDetails:get('profileDetails',{}),notes:get('notes',[]),bookmarks:get('bookmarks',[]),lessonBookmarks:get('lessonBookmarks',[]),customSourceFolders:get('customSourceFolders',[]),sourceFolder:'All',submissions:get('submissions',initialSubmissions),session:get('session',null),lastResult:get('lastResult',null),leaderboard:[],filter:'All',noteFilter:'All',selectedFolder:'General',search:'',subject:'math',lessonTab:'Lessons',reviewTopic:'All',reviewIndex:0,reviewReveal:false,quizCategory:'Topic Quiz',quizSetup:{subjects:[...new Set(playableQuestions.map(q=>q.subject))],sources:[...new Set(playableQuestions.map(q=>q.sourceId))],type:'All',count:5,timer:false,random:false,shuffleChoices:false,practice:true},importDraft:null,publishedCount:0,contentItems:[],contentFilter:'All',contentFolder:'All uploads',contentSearch:'',contentEditId:null,overlay:null,confirmAction:null,notice:null,calcExpression:'',calcAnswer:'0',calcHistory:get('calcHistory',[]),calcPanel:'display',calcMode:'COMP',calcInputs:{},calcToolResult:'',calcAngle:'DEG',calcMemory:0,supportEnabled:true,adminFilter:'All',accessUntil:0,config:{monthlyPrice:99,showGcashName:false,gcashDisplayName:'',gcashQrData:'./assets/gcash-owner-qr.jpg',latestVersionCode:2,latestVersionName:'1.0.1',updateUrl:'https://github.com/Kezero47/esas-reviewer-downloads/releases/download/v1.0/ESAS-Reviewer.apk'},users:[],userSearch:'',payments:[],messages:[],messageThreadUid:'',messageMenuId:'',activationCodes:[],pickedResourceName:'',updateInfo:null};
restoreCalculator(state,get('calcDevice',{}));
state.quizLibrary=migrateQuizLibrary(get('quizLibrary',[]),state.session,state.lastResult);put('quizLibrary',state.quizLibrary);if(state.session?.mode!=='ranked'&&state.session?.ids){const entry=state.quizLibrary.find(x=>JSON.stringify(x.session.ids)===JSON.stringify(state.session.ids)&&x.status!=='Completed');if(entry)state.session.libraryId=entry.id;}state.sourceExpanded=new Set();state.sourceOrganization=get('sourceOrganization',[]);state.lastRenderedPage=null;
state.sourceDetailsId='';state.reviewSource='';state.printableExamUnlocked=false;
state.premiumUntil=0;state.trialUntil=0;state.accessSource='Free';state.paymentFeedInitialized=false;
state.config={...state.config,latestVersionCode:Math.max(34,Number(state.config.latestVersionCode)||0),latestVersionName:'2.13.0',updateUrl:publicConfig.apkDownloadUrl,currentVersionCode:34,currentVersionName:'2.13.0'};
state.updateStatus={checking:!!window.NativeBridge,available:false,currentVersionCode:34,currentVersionName:'2.13.0',latestVersionCode:34,latestVersionName:'2.13.0'};
const rankSubjectIds=[...new Set(playableQuestions.map(question=>question.subject))];
state.rankProgress=migrateRankProgress(get('rankProgress',{}),rankSubjectIds);
state.rankSessions=get('rankSessions',{});
state.rankView='overall';
state.quizPreferences=quizPreferences();
state.quizSetup.random=true;state.quizSetup.timer=true;state.quizSetup.practice=false;state.quizSetup.count=40;state.quizSetup.type='Terminology';state.personalization=appearance(get('appearance',{}));
const OWNER_PREVIEW_EMAIL='kerrmagramo47@gmail.com';
const ownerEligible=()=>state.nativeOwner===true&&state.nativeUid&&state.profile.email?.trim().toLowerCase()===OWNER_PREVIEW_EMAIL;
const ownerPreview=()=>ownerEligible()&&state.profile.role==='owner-preview';
const entitlement=()=>({owner:ownerEligible(),accessUntil:state.accessUntil});
const premiumAccess=()=>hasPremiumAccess({owner:ownerEligible(),accessUntil:state.premiumUntil,plan:'premium'});
const fullAccess=()=>hasFullAccess(entitlement());
const inSpace=question=>studySpaceFor(question)===state.studySpace;
const spaceBank=()=>questionBank.filter(inSpace);
const entitledQuestions=()=>accessibleQuestions(playableQuestions.filter(isScorableQuestion),entitlement());
const availableQuestions=()=>entitledQuestions().filter(inSpace);
const visibleQuestionBank=()=>accessibleQuestions(spaceBank(),entitlement());
const spaceSources=()=>{const ids=new Set(spaceBank().map(q=>q.sourceId));return sourceRegistry.filter(source=>ids.has(source.id));};
const spaceSubjects=()=>{const ids=new Set(spaceBank().map(q=>q.subject));return subjects.filter(subject=>ids.has(subject.id));};
const recordSpace=record=>savedStudySpace(record,id=>questionIndex.get(id));
const spaceQuizLibrary=()=>state.quizLibrary.filter(entry=>recordSpace(entry.session)===state.studySpace);
state.studySpace=Object.hasOwn(STUDY_SPACES,get('studySpace','esas'))?get('studySpace','esas'):'esas';
state.darkPalette=get('darkPalette','charcoal')==='blue'?'blue':'charcoal';
function themePicker(){
  const active=state.theme==='light'?'light':state.darkPalette;
  return `<div class="study-spaces theme-options" role="group" aria-label="App theme">${[['light','Light'],['charcoal','Dark · Charcoal'],['blue','Dark · Blue']].map(([id,label])=>`<button type="button" data-theme-choice="${id}" aria-pressed="${active===id}">${label}</button>`).join('')}</div>`;
}
function studySpacePicker(){
  if(!state.nativeUid)return '';
  return `<div class="study-spaces" role="group" aria-label="Study space">${Object.entries(STUDY_SPACES).map(([id,item])=>`<button type="button" data-study-space="${id}" aria-pressed="${state.studySpace===id}">${item.label}</button>`).join('')}</div>`;
}
document.addEventListener('click',event=>{
  if(state.page!=='settings')return;
  const theme=event.target.closest('[data-theme-choice]');
  if(theme){
    const choice=theme.dataset.themeChoice;
    if(!['light','charcoal','blue'].includes(choice))return;
    state.theme=choice==='light'?'light':'dark';
    if(state.theme==='dark'){state.darkPalette=choice;put('darkPalette',choice);}
    put('theme',state.theme);
    render();
    document.querySelector(`[data-theme-choice="${choice}"]`)?.focus();
    return;
  }
  const button=event.target.closest('[data-study-space]');
  if(!button||!state.nativeUid||state.pendingCompletion)return;
  const next=button.dataset.studySpace;
  if(!Object.hasOwn(STUDY_SPACES,next)||next===state.studySpace)return;
  archiveActiveQuiz();
  resetReviewer();state.studySpace=next;state.quizBrowse={};state.renameQuizId=null;delete state.quizSetup.mixCounts;delete state.quizSetup.exactMix;delete state.quizSetup.quizName;
  put('studySpace',next);
  const pool=availableQuestions();
  state.quizSetup={...state.quizSetup,subjects:[...new Set(pool.map(q=>q.subject))],sources:[...new Set(pool.map(q=>q.sourceId))],type:'All'};
  delete state.quizSetup.topic;
  state.subject=null;state.reviewerTab='subjects';state.reviewSource=null;state.reviewTopic='All';
  state.recommendation=null;state.historyQuery='';state.libraryQuery='';state.examDraft=null;
  state.examWorkspace=null;state.examPreviewId=null;state.overlay=null;state.lastRenderedPage=null;
  render();
  document.querySelector(`button[data-study-space="${next}"]`)?.focus();
},true);
const rankForPercent=percent=>percent>=99?'SSS':percent>=95?'SS':percent>=90?'S':percent>=80?'A':percent>=70?'B':percent>=60?'C':percent>=50?'D':'E';
function showNotice(message,title='ESAS Reviewer'){state.notice={title,message};state.overlay='notice';render()}
function askConfirmation(message,action){state.confirmAction=action;state.notice={title:'Please confirm',message};state.overlay='confirm';render()}
state.nativeOwner=false;state.nativeUid=null;let tick=null;
window.esasNative={auth(result){const x=JSON.parse(result);if(x.error){showNotice(x.error,'Account');return}const previousUid=state.nativeUid;if(publicConfig.tournamentsEnabled===true&&x.uid&&!state.tournamentRecoveryChecked){state.tournamentRecoveryChecked=true;const abandoned=get('tournamentActive',null);if(abandoned?.uid===x.uid&&window.NativeBridge?.tournamentCall){put('tournamentActive',null);NativeBridge.tournamentCall(JSON.stringify({action:'invalidate',tournamentId:abandoned.tournamentId}));}}if(previousUid!==(x.uid||null)){if(previousUid){flushEditorDrafts();archiveActiveQuiz();}stopTick();studyStore.select(x.uid);loadAccountStudy();state.overlay=null;state.confirmAction=null;state.notice=null;state.pendingCompletion=false;state.committingQuiz=false;state.leaderboard=[];state.messages=[];threadCache=null;state.messageThreadUid='';state.messageMenuId='';state.chatSending={};state.chatDrafts={};state.threadFilter='all';state.alertFilter='all';state.messageSearch='';state.activationCodes=[];state.codeBusy=false;state.codeRequestUid=null;state.codeCreateOpen=false;state.codeDraft=null;state.codeCopyStatus='';state.codeQuery='';state.codePage=0;state.contentItems=[];state.importDraft=null;state.contentEditId=null;state.examWorkspace=null;state.examDraft=null;state.savingExam=false;state.examPreviewId=null;state.tournamentRecoveryChecked=false;state.page=x.uid?'home':'welcome';state.bulkGrantBusy=false;state.profileDetails={};state.users=[];state.ownerPage=0;state.userSearch="";state.accessFilter="All";state.onlineOnly=false;state.pdfAll=false;state.paymentQuery="";state.paymentFilter="All";state.organizerQuery="";state.sourceOrgDraft=null;state.codeFilter="ready";state.contentFolder="All uploads";state.contentSearch="";state.contentFilter="All";state.accessUntil=0;state.premiumUntil=0;state.trialUntil=0;state.printableExamUnlocked=false;state.accessSource='Free';state.payments=[];state.paymentFeedInitialized=false;}if(!x.uid){state.premiumUntil=0;}if(!x.uid&&state.tournamentAttempt){invalidateTournament();}state.nativeOwner=!!x.owner;state.nativeUid=x.uid||null;if(x.uid)window.NativeBridge?.loadDraft?.();state.submissions=[];put('submissions',state.submissions);if(x.email){if(x.owner&&window.NativeBridge)NativeBridge.loadContentManager();state.profile={...state.profile,name:x.name||x.email.split('@')[0],email:x.email,role:x.owner?'owner-preview':'learner-preview'};put('profile',state.profile);put('seen',true);configureOffline();const authPage=['welcome','login','register','forgot','profile'].includes(state.page);if(x.owner&&(!previousUid||authPage))go('admin');else if(!previousUid&&authPage)go('home');else {if(state.page==='home')loadTournament();render()}}else{const wasGuest=state.profile.role==='guest'&&get('seen',false);state.profile={name:'Guest',role:'guest'};put('profile',state.profile);put('seen',false);configureOffline();go('welcome')}},draft(result){const x=JSON.parse(result);if(!state.scanText)state.scanText=x.text||'';if(state.page==='scanner')render()},jsonlDraft(result){const x=JSON.parse(result);state.importDraft=x.count?x:null;if(ownerPreview()&&x.count)go('content-manager');else render()},contentManager(result){const x=JSON.parse(result);state.contentItems=Array.isArray(x.items)?x.items:[];{let pending=state.contentItems.filter(item=>item.status==='Draft'||item.status==='Needs Review');state.importDraft=pending.length?{count:pending.length,ready:pending.filter(item=>item.status==='Draft').length,held:pending.filter(item=>item.status==='Needs Review').length,duplicates:0}:null}render()},publishedQuestions(result){const x=JSON.parse(result),added=setPublishedQuestions(x.items||[]);refreshBankIndexes();state.publishedCount=added;const available=[...new Set(playableQuestions.map(q=>q.subject))];state.quizSetup.subjects=[...new Set([...(state.quizSetup.subjects||[]),...available])];state.quizSetup.sources=[...new Set([...(state.quizSetup.sources||[]),...playableQuestions.map(q=>q.sourceId)])];render()},submissions(result){const x=JSON.parse(result);state.submissions=x.items||[];put('submissions',state.submissions);render()},scan(result){const x=JSON.parse(result);if(x.error){showNotice(x.error,'Scanner');return}state.scanText=x.text||'';go('scanner')},importResult(result){const x=JSON.parse(result);showNotice(x.message||x.error||'Import processed','Content import')},error(message){showNotice(message,'Error')}};
Object.assign(window.esasNative,{entitlement(result){const x=JSON.parse(result);state.entitlementReady=true;state.premiumUntil=Number(x.premiumUntil||0);state.printableExamUnlocked=x.printableExamUnlocked===true;state.accessUntil=Number(x.accessUntil||0);state.trialUntil=Number(x.trialUntil||0);state.accessSource=x.source||'Free';configureOffline();render()},config(result){const x=JSON.parse(result);if(Array.isArray(x.sourceOrganization)){state.sourceOrganization=x.sourceOrganization;put('sourceOrganization',state.sourceOrganization);}state.config={...state.config,...x};if(Number(state.config.latestVersionCode||0)<2){state.config.latestVersionCode=2;state.config.latestVersionName='1.0.1';state.config.updateUrl='https://github.com/Kezero47/esas-reviewer-downloads/releases/download/v1.0/ESAS-Reviewer.apk'}state.supportEnabled=x.gcashEnabled!==false;render()},profileDetails(result){const x=JSON.parse(result);state.profileDetails={...state.profileDetails,...x};if(x.name)state.profile.name=x.name;put('profileDetails',state.profileDetails);put('profile',state.profile);render()},leaderboard(result){state.leaderboard=JSON.parse(result).items||[];render()},users(result){state.users=JSON.parse(result).items||[];render()},payments(result){const items=JSON.parse(result).items||[];const fresh=state.paymentFeedInitialized?newPendingPayments(state.payments,items):[];state.payments=items;state.paymentFeedInitialized=true;
if(ownerEligible())for(const item of fresh)notifyApp({id:'payment:'+item.id,title:'Payment submitted',body:'Awaiting review',target:'payment-management'});
if(ownerEligible()&&fresh.length&&(!state.overlay||state.overlay==='notice'))showNotice(`${fresh.length} new payment submission${fresh.length===1?'':'s'}. Open Payments to verify the transfer and approve the purchased product after the 12-hour waiting period.`,'Payment submitted');else render()},messages(result){
  const data=JSON.parse(result);
  if(!state.nativeUid||(data.uid&&data.uid!==state.nativeUid))return;
  state.messages=(data.items||[]).filter(m=>ownerEligible()||m.threadUid===state.nativeUid);
  if(['notifications','messages','owner-messages','more','admin'].includes(state.page))render();
  else updateBell();
},activationCodes(result){const x=JSON.parse(result);if(!ownerEligible()||(x.uid&&x.uid!==state.nativeUid))return;state.activationCodes=x.items||[];render()},resourcePicked(result){state.pickedResourceName=JSON.parse(result).fileName||'';render()},updateAvailable(result){state.updateInfo=JSON.parse(result);render()},operation(result){const x=JSON.parse(result);if(!x.error&&x.message==='Profile picture updated.'&&state.nativeUid)put(avatarKey(state.nativeUid),'photo');showNotice(x.message||x.error||'Done',x.error?'Could not complete':'Completed');if(window.NativeBridge&&!x.error){NativeBridge.loadAccountData();NativeBridge.loadSubmissions()}}});
Object.assign(window.esasNative,{
  qrphCheckout(result){const x=JSON.parse(result);state.qrphBusy=false;if(x.error)showNotice(x.error,'QR Ph payment');else render()},
  config(result){const x=JSON.parse(result);if(Array.isArray(x.sourceOrganization)){state.sourceOrganization=x.sourceOrganization;put('sourceOrganization',state.sourceOrganization);}state.config={...state.config,...x};if(Number(state.config.latestVersionCode||0)<34){state.config.latestVersionCode=34;state.config.latestVersionName='2.13.0';state.config.updateUrl=publicConfig.apkDownloadUrl}state.supportEnabled=x.gcashEnabled!==false;render()},
  updateStatus(result){const x=JSON.parse(result);state.updateStatus={...state.updateStatus,...x};if(x.available){state.updateInfo={versionCode:x.latestVersionCode,versionName:x.latestVersionName,releaseNotes:x.releaseNotes,updateUrl:x.updateUrl}}render()},
  updateAvailable(result){const x=JSON.parse(result);state.updateInfo=x;state.updateStatus={...state.updateStatus,checking:false,available:true,latestVersionCode:x.versionCode,latestVersionName:x.versionName,releaseNotes:x.releaseNotes,updateUrl:x.updateUrl};render()}
});
const subject=id=>subjects.find(s=>s.id===id)||subjects[0];
const nav=[['home','⌂','Home'],['reviewer','▥','Reviewer'],['printable-exam','▧','Print'],['quiz','play','Quiz'],['more','⋯','More']];
const badge=(s)=>`<span class="tag ${esc(s.toLowerCase())}">${esc(s)}</span>`;
const brandSymbol='<img class="brand-symbol" src="./assets/brand/symbol.png" alt="">';
const glyph=(icon,color='blue')=>`<span class="glyph ${color}">${uiIcon(icon)}</span>`;
function topbar(title='',back=null){return `<div class="topbar"><div class="row">${back?`<button class="icon-btn" data-go="${back}" aria-label="Back">${uiIcon('back')}</button>`:''}<div class="brand">${!back?`<span class="brand-mark">${brandSymbol}</span>`:''}<span>${title?esc(title):`<span class="brand-word">ESAS <em>Reviewer</em></span><small class="brand-subtitle">${STUDY_SPACES[state.studySpace].title}</small>`}</span></div></div><div class="row">${state.nativeUid?`<button class="icon-btn notification-bell" data-go="notifications" aria-label="Notifications"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="20" height="20" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M9 20a3 3 0 0 0 6 0"/></svg>${bellBadge()}</button>`:''}<button class="icon-btn" data-action="theme" title="Switch theme" aria-label="Switch theme">${uiIcon(state.theme==='light'?'☾':'☀')}</button><button class="avatar" data-go="profile" aria-label="Profile" data-avatar-preview>${avatarImage()}</button></div></div>`;}
function bottomNav(){return `<nav class="bottom-nav" aria-label="Main navigation">${nav.map(([id,icon,label])=>`<button class="nav-item ${navigationSection(state.page)===id?'active':''}" data-go="${id}" ${navigationSection(state.page)===id?'aria-current="page"':''}><b>${uiIcon(icon)}</b><span>${label}</span></button>`).join('')}</nav>`}
function title(text,sub='',back=null){return `${topbar('',back)}<header class="page-heading"><h1>${esc(text)}</h1>${sub?`<p>${esc(sub)}</p>`:''}</header>`}
function home(){
 const bank=spaceBank();
 const library=spaceQuizLibrary().sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0));
 const summary=studyOverview(bank,library,recordSpace(state.session)===state.studySpace?state.session:null);
 const resume=library.find(x=>x.status!=='Completed');
 const session=resume?.session,question=session?questionIndex.get(session.ids[session.index||0]):null;
 const progress=session?Math.round(session.ids.filter(id=>Number.isInteger(session.answers?.[id])).length/Math.max(1,session.ids.length)*100):0;
 const access=state.accessSource==='Free trial'&&state.trialUntil>Date.now()?`Free trial until ${new Date(state.trialUntil).toLocaleString()}`:accessLabel(state.accessUntil);
 const premium=premiumAccess(),hour=new Date().getHours(),greeting=hour<12?'Good morning,':hour<18?'Good afternoon,':'Good evening,';
 const recentIds=new Set();
 const spaceSourceIds=new Set(bank.map(q=>q.sourceId));
 sources: for(const entry of library){
  for(const id of entry.session.ids){
   const sourceId=questionIndex.get(id)?.sourceId;
   if(spaceSourceIds.has(sourceId)&&sourceIndex.has(sourceId))recentIds.add(sourceId);
   if(recentIds.size===4)break sources;
  }
 }
 const recent=Array.from(recentIds,id=>sourceIndex.get(id));
 const sourcesToShow=recent.length?recent:sourceRegistry.filter(source=>spaceSourceIds.has(source.id)).slice(0,4);
 const otherQuizzes=library.filter(entry=>entry!==resume).slice(0,2);
 return `${topbar()}${paymentAlert()}<header class="home-greeting"><h1>${greeting} ${esc(state.profileDetails.nickname||state.profileDetails.name||state.profile.name||'Learner')}</h1></header>
 <section class="continue-hero"><div class="continue-copy"><p class="overline">${session?'CONTINUE STUDYING':'START HERE'}</p><h2>${session?esc(resume.name||(question?subject(question.subject).name:savedQuizName(resume))):'Topic practice'}</h2>${session?`<p>Question ${(session.index||0)+1} of ${session.ids.length}</p>`:''}${session?`<div class="continue-progress"><div class="meter"><i style="width:${progress}%"></i></div><span>${progress}%</span></div>`:''}</div><svg class="session-sketch" viewBox="0 0 112 106" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true">
  <circle cx="56" cy="55" r="45" fill="currentColor" fill-opacity=".09" stroke="none"/>
  <g transform="rotate(-9 56 55)">
    <path d="M13 42v43q22-5 43 5 21-10 43-5V42" opacity=".55"/>
    <path d="M20 35q19-2 36 10 17-12 36-10v43q-19-2-36 10-17-12-36-10Z" fill="currentColor" fill-opacity=".16"/>
    <path d="M56 45v43M29 47l17 5m-17 4 17 5m-17 4 10 3M65 53l17-5m-17 14 17-5m-17 14 9-3"/>
  </g>
  <path d="M54 5q1 13 13 14-12 1-13 14-1-13-13-14Q53 18 54 5Z" fill="currentColor"/>
  <path d="M91 8v12m-6-6h12M10 27v8m-4-4h8"/>
 </svg><button class="btn wide" ${resume?`data-open-quiz="${esc(resume.id)}"`:'data-go="practice"'}>${session?'Resume':'Start practice'} ${uiIcon('arrow')}</button></section>
 <div class="home-layout"><div><section class="quick-shortcuts"><div class="section-head"><h2>Quick actions</h2><button class="link-button" data-go="more">All tools ›</button></div><div class="shortcut-strip">${[['practice','▣','Practice'],['quiz','play','Quiz'],['bookmarks','bookmark','Bookmarks'],['printable-exam','print','Print exams']].map(([go,icon,label])=>`<button class="shortcut" data-go="${go}"><span>${uiIcon(icon)}</span><strong>${label}</strong></button>`).join('')}</div></section>
<section class="progress-overview"><div class="section-head"><h2>Your progress</h2><button class="link-button" data-go="study-details">Study Coach ›</button></div><dl class="home-stats">
  <div><dt>Answered</dt><dd>${summary.answered.toLocaleString()}</dd></div>
  <div><dt>Accuracy</dt><dd>${summary.accuracy===null?'—':summary.accuracy+'%'}</dd></div>
  <div><dt>Subjects</dt><dd>${summary.subjects}</dd></div>
 </dl>${recommendationsView()}</section>
  ${otherQuizzes.length?`<section class="home-recent"><div class="section-head"><h2>Recent quizzes</h2><button class="link-button" data-go="quiz">See all ›</button></div>
 ${otherQuizzes.map(entry=>`<button class="action-row" data-open-quiz="${esc(entry.id)}">${glyph(entry.status==='Completed'?'▣':'play','cyan')}<span class="grow"><strong>${esc(savedQuizName(entry))}</strong><small>${entry.session.ids.length} question${entry.session.ids.length===1?'':'s'} · ${esc(entry.status)}</small></span><span class="chev">›</span></button>`).join('')}</section>`:''}
 <div class="home-extra-tools">${[['rank','♛','Ranked practice'],['calculator','∑','Calculator'],['notes','▤','Study notes']].map(([go,icon,label])=>`<button class="link-button" data-go="${go}">${uiIcon(icon)} ${label}</button>`).join('')}</div></div>
 <aside class="home-community">${state.tournamentStatusError?'<p class="notice" role="status">Tournament connection unavailable. Please open tournaments and refresh.</p>':''}<section class="tournament-feature"><span class="trophy-art" aria-hidden="true">${uiIcon('🏆')}</span><div class="grow"><h2>${esc(state.tournamentStatus?.tournament?.title||'Tournament')}</h2><p>${state.tournamentStatus?.tournament?.status==='live'?'A tournament is in progress.':'Challenge yourself and compete.'}</p></div><button class="btn secondary" data-go="tournaments">View tournaments ›</button></section>
 ${sourcesToShow.length?`<section class="recent-sources"><div class="section-head"><h2>${recent.length?'Recently used sources':'Explore sources'}</h2><button class="link-button" data-go="sources">See all ›</button></div>${sourcesToShow.map(source=>`<button class="action-row" data-source-details="${esc(source.id)}">${glyph('folder','cyan')}<span class="grow"><strong>${esc(source.title)}</strong><small>${esc(source.folderPath?.join(' · ')||source.kind||'Question source')}</small></span><span class="chev">›</span></button>`).join('')}</section>`:''} <section class="membership-strip" aria-label="Subscription"><span class="premium-crown">${uiIcon('♛')}</span><div class="grow"><strong>ESAS Premium</strong><small>${premium?'Active membership':esc(access)}</small></div><button class="btn secondary" data-go="support" aria-label="${premium?'Manage subscription':'Upgrade your plan'}">${premium?'Manage':'View plans'} <span aria-hidden="true">›</span></button></section>
</aside></div>`;
}
function tile(icon,name,desc,go,color){return `<button class="tile" data-go="${go}">${glyph(icon,color)}<span class="tile-arrow" aria-hidden="true">${uiIcon('arrow')}</span><h3>${name}</h3><p>${desc}</p></button>`}
function searchResults(){let q=state.search.toLowerCase();let found=subjects.filter(s=>s.name.toLowerCase().includes(q)||s.topics.some(t=>t.toLowerCase().includes(q)));return `<div class="section-head"><h2>Search results</h2></div>${found.map(s=>subjectRow(s)).join('')||'<div class="glass empty">No subjects found.</div>'}`}
function subjectRow(s,count){return `<button class="action-row" data-subject="${s.id}">${glyph(s.icon,s.color)}<span class="grow"><strong>${esc(s.name)}</strong><small>${count===undefined?s.topics.map(esc).join(' · '):count.toLocaleString()+' practice question'+(count===1?'':'s')}</small></span><span class="chev">›</span></button>`}
function legacyReviewer(){
 const query=state.search.toLowerCase(),match=text=>String(text).toLowerCase().includes(query);
 let content='';
 if(state.filter==='Bookmarks')content=savedQuestionsView();
 else if(state.filter==='Favorites')content=state.lessonBookmarks.filter(item=>spaceSubjects().some(s=>s.id===item.subject)&&match(item.topic+' '+item.subjectName)).map(item=>`<button class="action-row" data-saved-lesson="${esc(item.key)}"><span class="grow"><strong>${esc(item.topic)}</strong><small>${esc(item.subjectName)} · Saved topic</small></span></button>`).join('')||'<div class="empty">No saved topics. Open a subject topic and choose Bookmark.</div>';
 else if(state.filter==='Recent')content=[...spaceQuizLibrary()].sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0)).filter(item=>match(savedQuizName(item))).map(item=>`<button class="action-row" data-open-quiz="${esc(item.id)}"><span class="grow"><strong>${esc(savedQuizName(item))}</strong><small>${esc(item.status)} · ${item.session.ids.length} questions</small></span></button>`).join('')||'<div class="empty">No recent sessions. Start practice to build your history.</div>';
 else if(state.filter==='Resources')content=sources();
 return `${title('Reviewer library',state.filter,'reviewer')}<label class="search"><input aria-label="Search saved library" data-search="reviewer" value="${esc(state.search)}" placeholder="Search your library"></label><div class="chips">${['All','Favorites','Recent','Bookmarks','Resources'].map(f=>`<button class="pill ${state.filter===f?'active':''}" data-filter="${f}">${f}</button>`).join('')}</div><section data-reviewer-results>${content}</section>`;
}
function reviewerBookmarks(){
 const visible=new Map(visibleQuestionBank().map(q=>[q.id,q])),term=state.search.trim().toLowerCase();
 return state.bookmarks.map(id=>visible.get(id)).filter(q=>q&&[q.prompt,q.topic,subject(q.subject).name,sourceIndex.get(q.sourceId)?.title].join(' ').toLowerCase().includes(term));
}
function savedQuestionsView(){
 const undo=state.rvUndo?'<div class="rv-line" role="status"><small>Bookmark removed</small><button class="link-button" data-rv-undo>Undo</button></div>':'';
 return undo+(reviewerBookmarks().map(q=>`<div class="rv-line rv-bookmark"><button class="action-row rv-question" data-saved-question="${esc(q.id)}"><span class="grow"><strong>${esc(q.prompt)}</strong><small>${esc(subject(q.subject).name)} · ${esc(q.type)}</small></span></button><button class="rv-pin" aria-pressed="true" aria-label="Remove bookmark" data-rv-remove="${esc(q.id)}">★</button></div>`).join('')||'<div class="empty">No matching saved questions.</div>');
}
const reviewPrefsKey=()=>`reviewer.${state.nativeUid||'guest'}.${state.studySpace}`;
function reviewerPrefs(){
 const prefs=get(reviewPrefsKey(),{});
 return {pins:Array.isArray(prefs?.pins)?prefs.pins:[],sort:prefs?.sort||'default'};
}
function pinControl(key,label,pins){
 const pinned=pins.includes(key);
 return `<button class="rv-pin" data-rv-pin="${esc(key)}" aria-pressed="${pinned}" aria-label="${pinned?'Unpin':'Pin'} ${esc(label)}">${pinned?'★':'☆'}</button>`;
}
function reviewer(){
 if(state.filter!=='All')return legacyReviewer();
 const tab=state.reviewerTab||'subjects',sourceMode=tab==='sources',saved=tab==='saved';
 const query=state.search.trim().toLocaleLowerCase(),{pins,sort}=reviewerPrefs();
 const bank=visibleQuestionBank(),accessible=spaceSubjects(),scope=sourceMode?state.rvScope||'':'';
 const grouped=new Map(),counts=new Map(),topics=new Map();
 for(const q of bank){
  if(scope&&q.subject!==scope)continue;
  if(!grouped.has(q.sourceId))grouped.set(q.sourceId,[]);
  grouped.get(q.sourceId).push(q);
  if(!topics.has(q.subject))topics.set(q.subject,new Set());
  topics.get(q.subject).add(q.topic);
 }
 for(const q of availableQuestions())counts.set(q.subject,(counts.get(q.subject)||0)+1);
 const matches=text=>!query||text.toLocaleLowerCase().includes(query);
 const byName=(a,b)=>(a.name||a.title).localeCompare(b.name||b.title,undefined,{numeric:true});
 const ordered=(items,kind)=>items.filter(s=>!state.rvPinned||pins.includes(kind+s.id)).sort((a,b)=>
  Number(pins.includes(kind+b.id))-Number(pins.includes(kind+a.id))||
  (sort==='name'?byName(a,b):sort==='count'?size(b)-size(a):0));
 const size=s=>sourceMode?grouped.get(s.id)?.length||0:counts.get(s.id)||0;
 const sources=sourceRegistry.filter(s=>grouped.has(s.id));
 const eligible=sources.filter(s=>grouped.get(s.id).some(isScorableQuestion));
 const selected=eligible.filter(s=>state.quizSetup.sources.includes(s.id));
 const shown=ordered(sources.filter(s=>(!state.rvSelected||state.quizSetup.sources.includes(s.id))&&matches([s.title,...(s.folderPath||[])].join(' '))),'source:');
 const rows=ordered(accessible.filter(s=>matches([s.name,s.id,...s.topics,...(topics.get(s.id)||[])].join(' '))),'subject:');
 const leaf=s=>{
  const questions=grouped.get(s.id),active=state.quizSetup.sources.includes(s.id);
  return `<div class="rv-source">
   <div class="rv-line"><button class="action-row source-browser-leaf" data-review-source="${esc(s.id)}" data-review-whole-source>
    <span class="grow"><strong>${esc(s.title)}</strong><small>${questions.length} questions · Browse ›</small></span></button>
    ${pinControl('source:'+s.id,s.title,pins)}</div>
   <div class="rv-line"><button class="link-button" data-source-details="${esc(s.id)}">Details</button>
   ${questions.some(isScorableQuestion)?`<button class="rv-select" data-reviewer-source="${esc(s.id)}" aria-pressed="${active}">${active?'✓ Selected':'+ Select'}</button>`:'<small>Review only</small>'}</div>
  </div>`;
 };
 const flat=query||state.rvPinned||state.rvSelected||scope||sort!=='default'||state.rvFlat;
 const sourceView=()=>`<div class="rv-controls"><select aria-label="Filter sources by subject" data-rv-scope><option value="">All subjects</option>${accessible.map(s=>`<option value="${esc(s.id)}" ${scope===s.id?'selected':''}>${esc(s.name)}</option>`).join('')}</select>
  <button class="link-button" data-rv-flat>${flat?'Folders':'List view'}</button></div>
  <div class="rv-line rv-bulk"><button class="rv-select" data-rv-selected aria-pressed="${!!state.rvSelected}">${selected.length} source${selected.length===1?'':'s'} selected</button>
 ${!state.rvSelected&&shown.length?'<button class="link-button" data-rv-all>Select all</button>':''}<button class="link-button" data-reviewer-clear>Clear all</button></div>
  <button class="btn wide reviewer-start" data-reviewer-practice ${selected.length?'':'disabled'}>Practice selected (${selected.length}) ›</button>
  ${shown.length?flat?shown.map(leaf).join(''):sourceTreeMarkup(shown,leaf,true):'<div class="empty">No matching sources.</div>'}`;
 const subjectsView=()=>`<div class="subject-browser">${rows.map(s=>`<div class="rv-line">${subjectRow(s,counts.get(s.id)||0)}${pinControl('subject:'+s.id,s.name,pins)}</div>`).join('')||'<div class="empty">No matching subjects.</div>'}</div>`;
 const savedTopics=state.lessonBookmarks.filter(t=>topics.get(t.subject)?.has(t.topic)&&matches(t.topic+' '+t.subjectName));
 return `${title('Reviewer')}
 <div class="rv-tabs" role="group" aria-label="Browse material">
 ${[['subjects','Subjects'],['sources','Sources'],['questions','Questions'],['saved','Saved']].map(([id,label])=>`<button ${id==='questions'?'data-go="question-search"':`data-reviewer-tab="${id}"`} aria-pressed="${tab===id}">${label}</button>`).join('')}</div>
 <label class="search">${uiIcon('search')}<input aria-label="Search subjects or sources" placeholder="${sourceMode?'Search sources and folders':saved?'Search saved items':'Search subjects and topics'}" data-search="reviewer" value="${esc(state.search)}"></label>
 ${saved?'':`<div class="rv-controls"><select data-rv-sort aria-label="Sort materials">${[['default','Default order'],['name','Name A–Z'],['count','Most questions']].map(([id,name])=>`<option value="${id}" ${sort===id?'selected':''}>${name}</option>`).join('')}</select><button class="rv-select" data-rv-pinned aria-pressed="${!!state.rvPinned}">★ Pinned</button></div>`}
 <section data-reviewer-results>${saved?`<h2 class="rv-label">Topics · ${savedTopics.length}</h2>${savedTopics.map(t=>`<button class="action-row" data-saved-lesson="${esc(t.key)}"><span class="grow"><strong>${esc(t.topic)}</strong><small>${esc(t.subjectName)}</small></span>›</button>`).join('')}<h2 class="rv-label">Bookmarked questions</h2>${savedQuestionsView()}`:sourceMode?sourceView():subjectsView()}</section>
 <details class="reviewer-library-options"><summary>More from your library</summary><div class="chips">${['Favorites','Recent','Bookmarks','Resources'].map(f=>`<button class="pill" data-filter="${f}">${f}</button>`).join('')}</div><button class="link-button" data-go="bookmarks">Open saved questions ›</button></details>`;
}
function resetReviewFilters(){
 Object.assign(state,{libraryQuery:'',librarySubject:'',librarySource:'',libraryTopic:'',libraryType:'',libraryMarked:'',libraryPage:0,questionSearchScroll:0});
}
function resetReviewer(){
 resetReviewFilters();
 Object.assign(state,{rvScope:'',rvPinned:false,rvFlat:false,rvSelected:false,rvUndo:null,rvReturn:null,rvList:null,reviewerTab:'subjects',libraryBack:'reviewer',rvQuery:''});
}
function locateReview(q,rows,back){
 state.rvReturn=back;
 state.rvList=rows.map(item=>item.id);
 state.reviewIndex=Math.max(0,state.rvList.indexOf(q.id));
 state.reviewSource=q.sourceId;state.subject=q.subject;
 state.reviewReveal=false;state.reviewTopic='All';
 go('question-library');
}
function runQuestionSearch(form){
 const data=new FormData(form);
 state.libraryQuery=String(data.get('query')||'');
 state.librarySource=String(data.get('source')||'');
 state.librarySubject=String(data.get('subject')||'');
 state.libraryType=String(data.get('type')||'');
 state.libraryPage=0;state.questionSearchScroll=0;
}
document.addEventListener('input',event=>{
 if(event.target.form?.id!=='question-search-form'||event.target.name!=='query')return;
 runQuestionSearch(event.target.form);
 document.querySelector('[data-question-results]').innerHTML=questionResults(visibleQuestionBank());
});
document.addEventListener('change',event=>{
 const input=event.target;
 if(input.dataset?.rvSort!==undefined){
  if(!put(reviewPrefsKey(),{...reviewerPrefs(),sort:input.value}))return showNotice('Could not save sort order.');
  render();
 }else if(input.dataset?.rvScope!==undefined){
  state.rvScope=input.value;state.rvSelected=false;render();
 }else if(input.form?.id==='question-search-form'&&input.tagName==='SELECT'){
  runQuestionSearch(input.form);
  if(input.name==='subject'){state.librarySource='';state.libraryTopic='';}
  render();
 }else if(input.dataset?.rvJump!==undefined){
  const n=Number(input.value),length=reviewQuestions().length;
  if(!Number.isInteger(n)||n<1||n>length){input.value=state.reviewIndex+1;return;}
  state.reviewIndex=n-1;state.reviewReveal=false;render();
 }
});
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-rv-selected],[data-rv-all],[data-rv-remove],[data-rv-undo],[data-rv-pin],[data-rv-pinned],[data-rv-flat],[data-rv-browse],[data-rv-practice],[data-rv-marked],[data-rv-reset],[data-rv-topic-clear]');
 if(!el)return;
 event.preventDefault();event.stopImmediatePropagation();
 const data=el.dataset;
 if(data.rvRemove){
  const index=state.bookmarks.indexOf(data.rvRemove);
  if(index<0)return;
  state.rvUndo={id:data.rvRemove,index};
  state.bookmarks=state.bookmarks.filter(id=>id!==data.rvRemove);
  put('bookmarks',state.bookmarks);
 }else if(data.rvUndo!==undefined&&state.rvUndo){
  const {index,id}=state.rvUndo;
  if(!state.bookmarks.includes(id)){
   state.bookmarks=[...state.bookmarks];state.bookmarks.splice(index,0,id);
   put('bookmarks',state.bookmarks);
  }
  state.rvUndo=null;
 }else if(data.rvSelected!==undefined)state.rvSelected=!state.rvSelected;
 else if(data.rvAll!==undefined){
  const shown=[...document.querySelectorAll('[data-reviewer-source]')].map(button=>button.dataset.reviewerSource);
  state.quizSetup.sources=[...new Set([...state.quizSetup.sources,...shown])];
 }else if(data.rvPin){
  const prefs=reviewerPrefs(),pins=new Set(prefs.pins);
  if(pins.has(data.rvPin))pins.delete(data.rvPin);else pins.add(data.rvPin);
  if(!put(reviewPrefsKey(),{...prefs,pins:[...pins]}))return showNotice('Could not save pins.');
  if(state.reviewerTab==='sources')state.rvFlat=true;
 }else if(data.rvPinned!==undefined)state.rvPinned=!state.rvPinned;
 else if(data.rvFlat!==undefined){
  if(state.rvFlat||state.rvSelected||state.search||state.rvScope||state.rvPinned||reviewerPrefs().sort!=='default'){
   state.rvFlat=false;state.rvSelected=false;state.rvScope='';state.rvPinned=false;state.search='';
   put(reviewPrefsKey(),{...reviewerPrefs(),sort:'default'});
  }else state.rvFlat=true;
 }else if(data.rvBrowse!==undefined){
  resetReviewFilters();state.librarySubject=state.subject;state.libraryBack=state.page;
  if(state.page==='lesson')state.libraryTopic=state.topic;
  go('question-search');return;
 }else if(data.rvPractice!==undefined){
  const pool=availableQuestions().filter(q=>q.subject===state.subject);
  if(!pool.length)return;
  Object.assign(state.quizSetup,{subjects:[state.subject],sources:[...new Set(pool.map(q=>q.sourceId))],type:'All'});
  delete state.quizSetup.topic;go('practice');return;
 }else if(data.rvMarked!==undefined){state.libraryMarked=data.rvMarked;state.libraryPage=0;}
 else if(data.rvTopicClear!==undefined){state.libraryTopic='';state.libraryPage=0;}
 else if(data.rvReset!==undefined)resetReviewFilters();
 render();
},true);
document.addEventListener('click',event=>{
 const target=event.target.closest('[data-reviewer-tab],[data-reviewer-source],[data-reviewer-clear],[data-reviewer-practice]');if(!target)return;
 if(target.dataset.reviewerTab){if(state.reviewerTab!==target.dataset.reviewerTab)state.sourceExpanded.clear();state.reviewerTab=target.dataset.reviewerTab;state.rvPinned=false;state.rvSelected=false;state.search='';render();return;}
 if(target.hasAttribute('data-reviewer-clear')){
  const scoped=new Set(availableQuestions().filter(q=>!state.rvScope||state.rvScope===q.subject).map(q=>q.sourceId));
  state.quizSetup.sources=state.rvScope?state.quizSetup.sources.filter(id=>!scoped.has(id)):[];
  state.rvSelected=false;render();return;
 }
 if(target.dataset.reviewerSource){const ids=new Set(state.quizSetup.sources||[]),id=target.dataset.reviewerSource;ids.has(id)?ids.delete(id):ids.add(id);state.quizSetup.sources=[...ids];render();return;}
 if(target.hasAttribute('data-reviewer-practice')){delete state.quizSetup.topic;const pool=availableQuestions().filter(q=>(!state.rvScope||q.subject===state.rvScope)&&state.quizSetup.sources.includes(q.sourceId));if(!pool.length){showNotice('The selected sources have no questions eligible for scoring. You can still browse their questions in the reviewer.','No scored questions');return;}state.quizSetup.subjects=[...new Set(pool.map(q=>q.subject))];state.quizSetup.sources=[...new Set(pool.map(q=>q.sourceId))];state.quizSetup.type='All';go('practice');}
});
function reviewOverview(bank){
 const solving=bank.filter(q=>q.type==='Solving').length,terms=bank.filter(q=>q.type==='Terminology').length;
 return `<dl class="home-stats rv-stats"><div><dt>Questions</dt><dd>${bank.length}</dd></div><div><dt>Terms</dt><dd>${terms}</dd></div><div><dt>Solving</dt><dd>${solving}</dd></div></dl>`;
}
function subjectDetail(){
 const item=subject(state.subject),bank=visibleQuestionBank().filter(q=>q.subject===item.id);
 const topics=new Map();
 for(const q of bank)if(q.topic)topics.set(q.topic,(topics.get(q.topic)||0)+1);
 return `${title(item.name,'','reviewer')}${reviewOverview(bank)}
 <div class="rv-actions"><button class="btn" data-rv-browse>Browse questions</button><button class="btn secondary" data-rv-practice ${bank.some(isScorableQuestion)?'':'disabled'}>Practice</button></div>
 <button class="action-row" data-go="question-sources">${glyph('folder','cyan')}<span class="grow"><strong>Browse source questions</strong><small>${new Set(bank.map(q=>q.sourceId)).size} sources · ${bank.filter(isScorableQuestion).length} eligible for practice</small></span>›</button>
 <div class="section-head"><h2>Topics</h2><small>${topics.size}</small></div>
 ${[...topics].map(([topic,n])=>`<button class="action-row" data-topic="${esc(topic)}"><span class="grow"><strong>${esc(topic)}</strong><small>${n} source questions · Open topic</small></span><span>${state.lessonBookmarks.some(t=>t.subject===item.id&&t.topic===topic)?'★':'›'}</span></button>`).join('')||'<p class="empty">No accessible topics yet.</p>'}`;
}
function lesson(){
 const item=subject(state.subject),topic=state.topic||item.topics[0],key=item.id+'::'+topic;
 const saved=state.lessonBookmarks.some(t=>t.key===key);
 const bank=visibleQuestionBank().filter(q=>q.subject===item.id&&q.topic===topic);
 return `${title(topic,item.name,'subject')}${reviewOverview(bank)}
 <div class="rv-actions"><button class="btn" data-topic-practice ${bank.some(isScorableQuestion)?'':'disabled'}>Practice this topic</button>
 <button class="btn secondary" data-action="save-lesson" aria-pressed="${saved}">${saved?'★ Saved':'☆ Bookmark'}</button></div>
 <div class="section-head"><h2>Questions</h2><button class="link-button" data-rv-browse>View all ›</button></div>
 ${bank.slice(0,5).map(q=>questionResult(q)).join('')||'<div class="empty">No accessible questions.</div>'}`;
}
function sourceCard(source,kind=source.kind){return `<button type="button" class="source-detail-card glass pad" data-source-details="${esc(source.id)}"><div class="row between"><span class="tag">${esc(kind)}</span><span class="small muted">${source.pages?`${source.pages} pages`:'Page count not recorded'}</span></div><h3>${esc(source.title)}</h3><p class="small muted">${esc(source.status)}</p><span class="source-detail-link">View source details ›</span></button>`}
function sources(){return `<div class="stack">${spaceSources().map(source=>sourceCard(source)).join('')}</div>`}
function quizLibraryOptions(){
 return {...state.quizBrowse,sort:state.quizPreferences.sort,renameId:state.renameQuizId};
}
function quizHome(){
 const total=availableQuestions().length;
 return `${title('Quiz')}<div class="glass hero quiz-create"><h2>${total.toLocaleString()} practice question${total===1?'':'s'}</h2>
 ${total?'<button class="btn wide" data-go="quiz-setup">Create a quiz →</button>':'<p class="muted small">No practice questions available in this space yet.</p>'}</div>
 <div class="quiz-shortcuts"><button data-go="practice">${uiIcon('play')} Practice</button><button data-go="bookmarks">${uiIcon('bookmark')} Bookmarks</button><button data-go="study-details">Study Coach ›</button></div>
 <details class="quiz-modes"><summary>Quiz modes</summary>
 ${[['Topic Quiz','Practice by subject'],['Mock Exam','Mix subjects and sources'],['Previous Exams','Choose an individual RSU exam'],['Custom Quiz','Choose your settings'],['Results & History','Review your last attempt']].map(([name,desc])=>`<button class="action-row" data-quiz-category="${name}">${glyph('▣','blue')}<span class="grow"><strong>${name}</strong><small>${desc}</small></span><span class="chev">›</span></button>`).join('')}</details>
 ${savedQuizLibraryView(spaceQuizLibrary(),quizLibraryOptions())}`;
}
function quizMixPanel(setup,pool){
 const limits=[...quizMixLimits(pool,setup.subjects)];
 const sizes=spreadItems(normalizeQuizCount(setup.count,pool.length),limits.map(([,pair])=>pair[0]+pair[1]));
 setup.mixCounts??={};
 return `<section class="print-mix quiz-mix"><div class="print-head"><h3>Question mix</h3><button type="button" class="link-button" data-quiz-even>Split evenly</button></div>
 ${limits.map(([id,max],i)=>{
  const row=setup.mixCounts[id]??spreadItems(sizes[i],max);
  if(pool.length)setup.mixCounts[id]=row;
  return `<div class="print-subject"><div class="print-head"><strong>${esc(subject(id).name)}</strong><span data-mix-subtotal></span></div>
   <div class="exam-builder-grid">${MIX_TYPES.map((type,j)=>`<label class="field">${type}
    <input type="number" inputmode="numeric" min="0" max="${max[j]}" step="1" required data-mix-id="${esc(id)}" data-mix-index="${j}" value="${esc(row[j]??'')}" aria-label="${esc(subject(id).name)} ${type}"><small>${max[j]} available</small>
   </label>`).join('')}</div></div>`;
 }).join('')}
 <p data-mix-summary role="status"></p></section>`;
}
function refreshQuizTotals(){
 const root=document.querySelector('.quiz-build');
 if(!root?.querySelector)return;
 const setup=state.quizSetup,button=root.querySelector('[data-action="start-quiz"]');
 let terms=0,solving=0,invalid=false,estimate='';
 const rows=root.querySelectorAll('.quiz-mix .print-subject');
 if(setup.exactMix){
  for(const row of rows){
   const [t,s]=[...row.querySelectorAll('[data-mix-id]')].map(input=>{
    const bad=!input.validity.valid;
    input.setAttribute('aria-invalid',String(bad));invalid||=bad;
    return Number(input.value)||0;
   });
   row.querySelector('[data-mix-subtotal]').textContent=(t+s)+' items';
   terms+=t;solving+=s;
  }
  root.querySelector('[data-mix-summary]').textContent=invalid?'Check the highlighted counts.':`${terms} terms + ${solving} solving = ${terms+solving} items`;
  button.disabled=invalid||!terms&&!solving;
 }else{
  const input=root.querySelector('#quiz-count');
  button.disabled=!Number(input.dataset.available)||!input.validity.valid;
  input.setAttribute('aria-invalid',String(!input.validity.valid));
  const count=normalizeQuizCount(input.value,Number(input.max));
  if(setup.type==='Terminology')terms=count;
  else if(setup.type==='Solving')solving=count;
  else{
   const maxSolve=Math.min(count,Number(input.dataset.solving));
   const minSolve=Math.max(0,count-(Number(input.dataset.available)-Number(input.dataset.solving)));
   if(maxSolve===minSolve){terms=count-minSolve;solving=minSolve;}
   else estimate=`${count+3*minSolve}–${count+3*maxSolve} min · depends on the drawn items`;
  }
 }
 const timer=root.querySelector('[data-quiz-duration]');
 if(timer){
  const minutes=terms*questionMinutes('Terminology')+solving*questionMinutes('Solving');
  timer.textContent=button.disabled?'':minutes?`${minutes} min total`:estimate;
 }
}
function quizSwitch(action,label,on,help=''){
 return `<div class="switch-row"><div><strong>${label}</strong>${help?`<div class="small muted">${help}</div>`:''}</div>
 <button class="toggle ${on?'on':''}" role="switch" aria-label="${label}" aria-checked="${on}" data-action="${action}"></button></div>`;
}
function quizOptions(setup,pool,desired){
 return `${quizSwitch('mix-toggle','Exact mix by subject',!!setup.exactMix,'Set terminology and solving counts')}
 ${setup.exactMix?quizMixPanel(setup,pool):`${quizTypePicker()}<label class="field">Number of questions<input id="quiz-count" type="number" inputmode="numeric" required data-available="${pool.length}" data-solving="${pool.filter(q=>q.type==='Solving').length}" min="1" max="${Math.max(1,pool.length)}" value="${desired}"><small>Up to ${pool.length} available</small></label>`}
 ${quizSwitch('practice-toggle','Practice mode',setup.practice,'Check answers as you go')}
 ${setup.practice?'':quizSwitch('timer-toggle','Countdown timer',setup.timer,'1 min per term · 4 min per solving item')}
 ${setup.timer&&!setup.practice?'<div class="quiz-clock"><strong data-quiz-duration></strong><small>Time continues when you leave. Answers submit at zero.</small></div>':''}
 ${quizSwitch('random-toggle','Randomize questions',setup.random)}
 ${quizSwitch('choice-shuffle-toggle','Shuffle choices',setup.shuffleChoices)}`;
}

function quizTypePicker(){return `<fieldset class="subject-picker"><legend>Question type</legend><div class="row" role="group" aria-label="Question type">${['All','Terminology','Solving'].map(type=>`<button type="button" class="pill ${state.quizSetup.type===type?'active':''}" data-quiz-type="${type}" aria-pressed="${state.quizSetup.type===type}">${type}</button>`).join('')}</div></fieldset>`;}
function quizSetup(){let s=state.quizSetup,availableSubjects=spaceSubjects().filter(x=>playableQuestions.some(q=>inSpace(q)&&q.subject===x.id)),selected=normalizeSelectedSubjects(s.subjects??s.subject,availableSubjects.map(x=>x.id));s.subjects=selected;delete s.subject;let matches=filterQuizQuestions(playableQuestions,s),allSelected=selected.length===availableSubjects.length;let countFor=id=>playableQuestions.filter(q=>q.subject===id&&(s.source==='all'||q.sourceId===s.source)&&(s.type==='All'||q.type===s.type)).length;return `${title(state.quizCategory,'QUIZ SETUP','quiz')}<div class="glass pad"><fieldset class="subject-picker"><legend>Subjects</legend><button type="button" class="subject-option all ${allSelected?'selected':''}" data-quiz-subject="all" aria-pressed="${allSelected}"><span><strong>All available subjects</strong><small>${playableQuestions.filter(q=>(s.source==='all'||q.sourceId===s.source)&&(s.type==='All'||q.type===s.type)).length} questions with current filters</small></span><span class="subject-check">${allSelected?'✓':'＋'}</span></button><div class="subject-option-grid">${availableSubjects.map(x=>{let active=selected.includes(x.id);return `<button type="button" class="subject-option ${active?'selected':''}" data-quiz-subject="${x.id}" aria-pressed="${active}"><span><strong>${esc(x.name)}</strong><small>${countFor(x.id)} available</small></span><span class="subject-check">${active?'✓':'＋'}</span></button>`}).join('')}</div></fieldset><div class="notice quiz-availability"><strong>${selected.length} subject${selected.length===1?'':'s'} selected · ${matches.length} matching questions</strong><span>${selected.map(id=>esc(subject(id).name)).join(' · ')}</span></div><label class="field">Source<select id="quiz-source"><option value="all">All initial sources</option>${sourceRegistry.map(x=>`<option value="${x.id}" ${s.source===x.id?'selected':''}>${esc(x.title)}</option>`).join('')}</select></label>${quizTypePicker()}<label class="field">Number of questions<select id="quiz-count">${[5,10,20,40,80,100].map(n=>`<option value="${n}" ${s.count===n?'selected':''}>Up to ${n}</option>`).join('')}</select></label><div class="switch-row"><div><strong>Practice mode</strong><div class="small muted">Show correct and incorrect answers immediately</div></div><button class="toggle ${s.practice?'on':''}" data-action="practice-toggle" aria-label="Toggle practice mode"></button></div><div class="switch-row"><div><strong>Countdown timer</strong><div class="small muted">Auto-submit when time runs out</div></div><button class="toggle ${s.timer?'on':''}" data-action="timer-toggle" aria-label="Toggle timer"></button></div><div class="switch-row"><div><strong>Randomize questions</strong></div><button class="toggle ${s.random?'on':''}" data-action="random-toggle" aria-label="Toggle question order"></button></div><div class="switch-row"><div><strong>Shuffle choices</strong><div class="small muted">Off by default for source exams</div></div><button class="toggle ${s.shuffleChoices?'on':''}" data-action="choice-shuffle-toggle" aria-label="Toggle choice shuffle"></button></div><button class="btn wide" data-action="start-quiz" ${matches.length?'':'disabled'}>Start ${esc(state.quizCategory)} →</button><p class="footnote">Questions are drawn only from the selected subjects. A single selected subject works exactly like the original flow.</p></div>`}

function practiceTapHint(session,pending,revealed){
  if(!usesPracticeDoubleTap(session)||revealed)return '';
  return `<p class="small muted" aria-live="polite">${pending===undefined?'Tap an answer twice to check it.':'Tap the highlighted answer again to check it.'}</p>`;
}
function activeQuiz(){let ss=state.session;if(!ss)return quizHome();let q=questionBank.find(x=>x.id===ss.ids[ss.index]);if(!q)return `${title('Quiz unavailable','SOURCE QUESTION CHANGED','quiz')}<div class="notice">Start a new quiz.</div>`;let n=ss.index+1,chosen=ss.answers[q.id],revealed=ss.practice&&chosen!==undefined,pending=pendingPracticeAnswer(state.practicePending,ss,q.id);return `<div class="quiz-head"><button class="icon-btn" data-action="exit-quiz" aria-label="Exit quiz">×</button><div class="brand">${esc(ss.category)}</div><span class="pill" data-clock>${ss.timer?formatElapsed(Date.now()-ss.startedAt):ss.practice?'Practice mode':'No timer'}</span></div><div class="row between"><span class="small muted">Question ${n} of ${ss.ids.length} · ${esc(q.type)}</span><button class="link-button" data-action="bookmark-question">${state.bookmarks.includes(q.id)?'★ Saved':'☆ Bookmark'}</button></div><div class="meter quiz-progress"><i style="width:${n/ss.ids.length*100}%"></i></div><div class="glass question-card"><span class="tag question-subject">${esc(subject(q.subject).name)}</span><h2>${esc(q.prompt)}</h2>${questionMediaHtml(q)}${practiceTapHint(ss,pending,revealed)}${(ss.choiceOrders?.[q.id]||[0,1,2,3]).map((original,i)=>{let feedback=practiceChoiceState(original,chosen??pending,q.answer,revealed);return `<button class="choice ${feedback}" data-answer="${original}" ${usesPracticeDoubleTap(ss)?'data-practice-confirm':''} aria-pressed="${(chosen??pending)===original}" ${revealed?'disabled':''}><span class="choice-letter">${'ABCD'[i]}</span><span>${esc(displayedChoiceText(q,original,ss.choiceOrders?.[q.id]))}</span></button>`}).join('')}${revealed?`<div class="answer-feedback ${chosen===q.answer?'correct':'incorrect'}"><strong>${chosen===q.answer?'Correct!':`Not quite. The correct answer is ${displayedAnswerLetter(session.choiceOrders?.[question.id],question.answer)}.`}</strong>${explanationView(q)}${q.formula?`<span>Formula: ${esc(q.formula)}</span>`:''}</div>`:''}</div><div class="sticky-actions"><button class="btn secondary" data-action="prev" ${ss.index===0?'disabled':''}>← Previous</button><button class="btn" data-action="${n===ss.ids.length?'finish':'next'}">${n===ss.ids.length?'Finish quiz':'Next →'}</button></div><div class="row between" style="margin-top:14px"><span class="small muted">${ss.practice?'Practice feedback is saved with your answer.':'Answers saved on this device.'}</span><button class="pill" data-action="calc-overlay">∑ Calculator</button></div>`}

function results(){let r=state.lastResult;if(!r)return `${title('Results','QUIZ HISTORY','quiz')}<div class="glass empty">No completed quiz yet.</div>`;let attemptTopics=r.topicStats||{},attemptSubjects=r.subjectStats||{};return `${title('Your results','PRACTICE COMPLETE','quiz')}${r.legacyReview||!r.questions?'<div class="notice">Legacy attempt: review uses the current question bank. The saved score is unchanged.</div>':''}${r.excluded?.length?`<div class="notice">${r.excluded.length} question(s) excluded from scoring: ${r.excluded.map(x=>esc(x.id)+': '+esc(x.reason)).join('; ')}</div>`:''}${r.timedOut?'<div class="notice">Time is up. Your saved answers were submitted automatically.</div>':''}<p class="small muted">${(r.unanswered??r.ids.filter(id=>r.answers[id]===undefined).length)} unanswered</p><section class="result-score"><div class="accuracy-ring" style="--progress:${Math.round(r.correct/Math.max(1,r.total)*100)}%"><div><strong>${Math.round(r.correct/Math.max(1,r.total)*100)}%</strong><small>${r.correct} of ${r.total}</small></div></div><div><h2>Quiz completed</h2><p class="muted">Keep going. Every session counts.</p><span class="small muted">${r.seconds}s elapsed</span></div></section><div class="result-totals"><span><strong>${r.correct}</strong>✓ Correct</span><span><strong>${Math.max(0,r.total-r.correct-(r.unanswered??r.ids.filter(id=>r.answers[id]===undefined).length))}</strong>× Incorrect</span><span><strong>${(r.unanswered??r.ids.filter(id=>r.answers[id]===undefined).length)}</strong>− Unanswered</span></div>${r.mode!=='ranked'?`<div class="retry-actions glass pad"><button class="btn" data-action="retry-exam">Retry the exam</button><button class="btn secondary" data-action="retry-wrong" ${wrongAnswerIds(availableQuestions(),r).length?'':'disabled'}>Retry all wrong answers (${wrongAnswerIds(availableQuestions(),r).length})</button><button class="btn secondary" data-action="retry-shuffle">Retry and shuffle</button></div>`:''}<div class="section-head"><h2>Subject performance</h2></div><div class="result-breakdown">${Object.entries(attemptSubjects).map(([id,v])=>`<div class="glass pad small"><strong>${esc(subject(id).name)}</strong><span>${v.correct}/${v.attempts} correct · ${Math.round(v.correct/v.attempts*100)}%</span></div>`).join('')||'<p class="small muted">Subject details are available after your next quiz.</p>'}</div><div class="section-head"><h2>Topic performance</h2></div><div class="result-breakdown">${Object.entries(attemptTopics).sort((a,b)=>a[0].localeCompare(b[0])).map(([topic,v])=>`<div class="glass pad small"><strong>${esc(topic.split(' / ').slice(1).join(' / ')||topic)}</strong><span>${v.correct}/${v.attempts} correct · ${Math.round(v.correct/v.attempts*100)}%</span></div>`).join('')||'<p class="small muted">Topic details are available after your next quiz.</p>'}</div><div class="section-head"><h2>Topics to revisit</h2></div>${Object.entries(attemptTopics).filter(([,v])=>v.correct<v.attempts).sort((a,b)=>a[1].correct/a[1].attempts-b[1].correct/b[1].attempts).slice(0,3).map(([topic,v])=>`<div class="glass pad small" style="margin-bottom:8px">${esc(topic)} · ${v.correct}/${v.attempts} correct</div>`).join('')||'<p class="small muted">No missed topics in this attempt.</p>'}<div class="section-head"><h2>Answer review</h2></div>${r.ids.map((id,i)=>{let q=(r.questions||questionBank).find(x=>x.id===id),a=r.answers[id],order=r.choiceOrders?.[id]||[0,1,2,3];if(!q)return `<div class="notice">Question ${i+1}: unavailable in this legacy attempt.</div>`;const excluded=r.excluded?.find(x=>x.id===id);return `<div class="glass pad answer-review-card" style="margin-bottom:10px"><div class="row between"><span class="small muted">Question ${i+1} · ${esc(q.section)} #${q.number}</span>${badge(excluded?'Excluded':a===undefined?'Unanswered':a===q.answer?'Correct':'Review')}</div><h3>${esc(q.prompt)}</h3>${questionMediaHtml(q)}<p class="small">Your answer: <strong>${a===undefined?'Unanswered':`${displayedAnswerLetter(order,a)} · ${esc(displayedChoiceText(q,a,order))}`}</strong><br>Correct answer: <strong>${excluded||!isScorableQuestion(q)?'Not scored; answer awaiting verification':`${displayedAnswerLetter(order,q.answer)} · ${esc(displayedChoiceText(q,q.answer,order))}`}</strong></p>${explanationView(q)}<p class="small muted">Answer basis: ${esc(q.answerSource)}</p>${q.sourceNote?`<div class="notice">Source note: ${esc(sourceNote(q))}</div>`:''}<p class="small muted">${esc(q.sourceTitle||sourceIndex.get(q.sourceId)?.title||q.sourceId)} · PDF page ${esc(q.pdfPages?.join('–')||q.pdfPage)}</p></div>`}).join('')}<button class="btn secondary wide" data-go="quiz-setup">Try another quiz</button>`}

function noteRow(n){return `<div class="action-row"><button class="note-row-main grow" data-edit-note="${esc(n.id)}">${glyph(n.formula?'∑':'▤',n.formula?'cyan':'amber')}<span class="grow"><strong>${esc(n.title||'Untitled note')}</strong><small>${esc(n.folder||'General')} · ${esc((n.body||n.formula||'').slice(0,42))}</small></span></button><button class="icon-btn note-pin" data-note-pin="${esc(n.id)}" title="${n.pinned?'Unpin':'Pin'} note" aria-label="${n.pinned?'Unpin':'Pin'} note">${n.pinned?'★':'☆'}</button></div>`}
function notes(){
 const query=state.search.trim().toLowerCase();
 const folders=[...new Set(['General','Reviewer','Formulas','Quiz Mistakes',...state.notes.map(n=>n.folder||'General')])];
 const list=state.notes.filter(n=>(!state.noteScope||(n.folder||'General')===state.noteScope)&&
  (state.noteFilter!=='Pinned'||n.pinned)&&(state.noteFilter!=='Formulas'||n.formula)&&
  [n.title,n.body,n.formula,n.folder,n.questionExcerpt].join(' ').toLowerCase().includes(query));
 if(state.noteOrder==='title')list.sort((a,b)=>String(a.title).localeCompare(String(b.title),undefined,{numeric:true}));
 if(state.noteOrder==='pinned')list.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned));
 return `${title('Study notes','','more')}${noteDraftPanel()}
 <div class="rv-actions"><button class="btn" data-action="new-note">＋ New note</button><button class="btn secondary" data-go="note-folders">Folders</button></div>
 <label class="search">${uiIcon('search')}<input aria-label="Search notes" placeholder="Search notes and formulas" data-search="notes" value="${esc(state.search)}"></label>
 <div class="rv-controls"><select aria-label="Filter by folder" data-notes-scope><option value="">All folders</option>${folders.map(name=>`<option value="${esc(name)}" ${name===state.noteScope?'selected':''}>${esc(name)}</option>`).join('')}</select>
 <select aria-label="Sort notes" data-notes-order>${[['recent','Recent first'],['title','Title A–Z'],['pinned','Pinned first']].map(([key,label])=>`<option value="${key}" ${state.noteOrder===key?'selected':''}>${label}</option>`).join('')}</select></div>
 <div class="rv-tabs">${['All','Pinned','Formulas'].map(name=>`<button data-note-filter="${name}" aria-pressed="${state.noteFilter===name}">${name}</button>`).join('')}</div>
 <div class="tool-head"><small>${list.length} of ${state.notes.length} notes</small>${state.search||state.noteScope||state.noteFilter!=='All'?'<button class="link-button" data-notes-clear>Clear filters</button>':''}</div>
 ${list.map(noteRow).join('')||`<p class="empty">${state.notes.length?'No matching notes.':'No notes yet.'}</p>`}`;
}
function savedTools(){
 const term=state.search.trim().toLowerCase(),available=new Set(visibleQuestionBank().map(q=>q.subject+'::'+q.topic));
 const topics=state.lessonBookmarks.filter(t=>available.has(t.subject+'::'+t.topic)&&[t.topic,t.subjectName].join(' ').toLowerCase().includes(term));
 return `${title('Bookmarks','','more')}<label class="search">${uiIcon('search')}<input data-search="bookmarks" type="search" aria-label="Search bookmarks" placeholder="Search topics and questions" value="${esc(state.search)}"></label>
 ${topics.length?`<h2 class="rv-label">Topics · ${topics.length}</h2>${topics.map(t=>`<button class="action-row" data-saved-lesson="${esc(t.key)}"><span class="grow"><strong>${esc(t.topic)}</strong><small>${esc(t.subjectName)}</small></span>›</button>`).join('')}`:''}
 <h2 class="rv-label">Questions · ${reviewerBookmarks().length}</h2>${savedQuestionsView()}`;
}
function savedFormulas(){
 const term=state.search.trim().toLowerCase();
 const list=state.notes.filter(n=>n.formula&&[n.title,n.formula,n.folder].join(' ').toLowerCase().includes(term));
 return `${title('Saved formulas','','more')}<label class="search">${uiIcon('search')}<input aria-label="Search formulas" type="search" data-search="formulas" placeholder="Title, formula or folder" value="${esc(state.search)}"></label>
 <button class="btn secondary wide" data-more-formula>＋ Add formula</button>
 ${list.map(n=>`<button class="action-row" data-edit-note="${esc(n.id)}">${glyph('∑','violet')}<span class="grow"><strong>${esc(n.title)}</strong><small>${esc(n.formula)}</small></span>›</button>`).join('')||'<div class="empty">No matching formulas.</div>'}`;
}
function helpView(){
 const entries=[
  ['Where is my study data saved?','Notes and attempts stay on this device. Export a backup before switching devices or clearing app data.','backup','Backup & recovery'],
  ['How do I change subjects or themes?','Choose your study space or appearance in Settings. Each space has its own subjects and sources.','settings','Settings'],
  ['How does the countdown work?','Timed quizzes allow one minute per term and four minutes per solving item. The timer continues when you leave.','quiz','Open quizzes'],
  ['Why are some questions review only?','Questions with unresolved source or answer issues stay out of scored practice.','question-search','Browse questions'],
  ['Can I use the calculator in a quiz?','Open the calculator from the active quiz to keep the question on screen.','calculator','Calculator'],
  ['How do I print an exam?','Choose subjects and sources in Print. Create a set, download the Word document, then print it from a document viewer.','printable-exam','Print'],
  ['How can I check offline access?','Check your offline status in Settings. On the web, finish setup before disconnecting.','offline','Offline study'],
  ['Where can I manage my plan?','Open Plans & support for access, activation and payment options.','support','Plans & support']
 ];
 const shown=entries.filter(row=>row.join(' ').toLowerCase().includes(state.search.trim().toLowerCase()));
 return `${title('Help & FAQs','','more')}<label class="search">${uiIcon('search')}<input type="search" aria-label="Search help" data-search="help" value="${esc(state.search)}" placeholder="Search help"></label>
 ${shown.map(([q,answer,id,label])=>`<details class="help-item"><summary>${esc(q)}</summary><p>${esc(answer)}</p><button class="link-button" ${['backup','offline'].includes(id)?`data-settings-link="${id}"`:`data-go="${id}"`}>${esc(label)} ›</button></details>`).join('')||'<p class="empty">No matching topics.</p>'}`;
}
function aboutView(){
 return `${title('About','','more')}<div class="glass pad"><div class="brand-about"><img src="./assets/brand/logo-stacked.png" alt="ESAS Reviewer"></div>
 <h2>ESAS Reviewer</h2><p>${esc(window.ESAS_WEB?publicConfig.apkVersion:'Version '+(state.updateStatus?.currentVersionName||state.config?.currentVersionName||'2.13.0'))}</p>
 <button class="btn wide" data-go="app-update">App updates</button>
 <div class="rv-actions"><button class="link-button" data-settings-link="privacy">Data & privacy</button><button class="link-button" data-go="help">Help & FAQs</button></div></div>`;
}
document.addEventListener('change',event=>{
 const input=event.target;
 if(input.dataset?.notesScope!==undefined){state.noteScope=input.value;state.selectedFolder=input.value||'General';render();}
 if(input.dataset?.notesOrder!==undefined){state.noteOrder=input.value;render();}
});
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-notes-clear],[data-more-formula],[data-text-note]');
 if(!button)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(button.hasAttribute('data-notes-clear')){
  state.search='';state.noteFilter='All';state.noteScope='';state.selectedFolder='General';render();return;
 }
 if(state.noteDraft){showNotice('Resume or discard your unfinished note in Study notes first.','Note draft');return;}
 const scan=button.hasAttribute('data-text-note');
 const body=scan?document.querySelector('#scan-text')?.value||'':'';
 if(scan&&!body.trim()){showNotice('Scan a page or enter some text first.','Empty draft');return;}
 state.editNote=null;
 state.noteDraft={uid:state.nativeUid,id:null,values:{title:scan?'Scanned note':'',folder:scan?'Reviewer':'Formulas',body,formula:'',pinned:false}};
 put('noteDraft',state.noteDraft);go('note-edit');
});
function noteFolders(){let folders=['General','Reviewer','Formulas','Quiz Mistakes'];return `${title('Folders','','notes')}${folders.map((f,i)=>`<button class="action-row" data-note-folder="${esc(f)}">${glyph(['▤','▥','∑','▣'][i],['blue','green','violet','coral'][i])}<span class="grow"><strong>${f}</strong><small>${state.notes.filter(n=>n.folder===f).length} notes</small></span><span class="chev">›</span></button>`).join('')}`}
function noteFolder(){let list=state.notes.filter(n=>n.folder===state.selectedFolder);return `${title(state.selectedFolder,'NOTES FOLDER','note-folders')}${list.map(noteRow).join('')||'<div class="glass empty">No notes in this folder yet.</div>'}<button class="btn wide" data-action="new-note">＋ Add a note</button>`}
function noteEdit(){let n=state.notes.find(x=>x.id===state.editNote)||{title:'',body:'',folder:state.selectedFolder||'General',formula:'',pinned:false};if(state.noteDraft?.uid===state.nativeUid&&state.noteDraft.id===state.editNote)n={...n,...state.noteDraft.values};state.noteDraft={uid:state.nativeUid,id:state.editNote,values:n};return `${title(n.id?'Edit note':'New note','','notes')}<form id="note-form" class="glass pad"><label class="field">Title<input name="title" maxlength="100" placeholder="e.g. Ohm’s Law" value="${esc(n.title)}" required></label><label class="field">Folder<select name="folder">${['General','Reviewer','Formulas','Quiz Mistakes'].map(x=>`<option ${n.folder===x?'selected':''}>${x}</option>`).join('')}</select></label><label class="field">Formula (optional)<input name="formula" placeholder="e.g. V = IR" value="${esc(n.formula||'')}"></label><label class="field">Your notes<textarea name="body" placeholder="Write your thoughts here...">${esc(n.body)}</textarea></label>${n.questionId?`<p class="notice">Question reference: ${esc(n.questionExcerpt||n.questionId)} <button type="button" class="link-button" data-note-question="${esc(n.questionId)}">Open question</button></p>`:''}<div class="note-editor-tools"><button class="pill" type="button" data-insert="Σ">Σ Symbol</button><button class="pill" type="button" data-insert="∫">∫ Integral</button><button class="pill" type="button" data-insert="√">√ Root</button><button class="pill" type="button" data-insert="Ω">Ω Ohm</button></div><label class="switch-row"><span>Pin this note</span><input type="checkbox" name="pinned" ${n.pinned?'checked':''}></label><div class="softline"></div><div class="row"><button class="btn grow" type="submit">Save note</button>${n.id?'<button class="btn secondary" type="button" data-action="delete-note">Delete</button>':''}</div></form>`}
const moreKey=()=>`quickTools.${state.nativeUid||'guest'}`;
function toolGroups(){
 const updates=state.updateStatus||{},version=updates.currentVersionName||state.config?.currentVersionName;
 const unread=inboxEvents().filter(n=>!n.read).length;
 const chats=state.nativeUid&&(ownerPreview()||!ownerEligible());
 const messages=chats?conversationRows().reduce((sum,t)=>sum+t.unread.length,0):0;
 const ids=new Set(visibleQuestionBank().map(q=>q.id));
 const saved=state.bookmarks.filter(id=>ids.has(id)).length;
 const tools=[
  ['Study',[
   ['notes','▤','Study notes',state.noteDraft?'Unfinished draft':`${state.notes.length} notes · ${state.notes.filter(n=>n.pinned).length} pinned`,'folders ideas write'],
   ['bookmarks','bookmark','Bookmarks',`${saved} saved questions`,'favorites topics'],
   ['terminology','▥','Terminology','Terms and meanings','glossary definitions'],
   ['sources','folder','Source library',`${spaceSources().length} sources`,'references books folders'],
   ['study-details','◇','Study Coach','Weak topics and daily practice','progress accuracy review'],
   ['rank','♛','Ranked practice','Progress from E to SSS','rankings leaderboard']
  ]],
  ['Tools',[
   ['calculator','∑','Calculator','Scientific and engineering tools','math calculate'],
   ['scanner','▧','Scan & extract',state.scanText?'Saved text draft':'PDF, image and text','ocr document camera'],
   ['formulas','▣','Saved formulas',`${state.notes.filter(n=>n.formula).length} equations`,'notes'],
   ['note-folders','folder','Note folders','Organize study notes','files']
  ]],
  ['Account',[
   ...(chats?[[ownerPreview()?'owner-messages':'messages','message','Messages',messages?messages+' unread':ownerPreview()?'Conversations':'Contact support','inbox chat',messages]]:[]),
   ['notifications','▣','Notifications',unread?unread+' unread':'Account and content updates','alerts inbox',unread],
   ['tournaments','🏆','Tournament','Challenges, results and rankings','competition'],
   ['support','card','Plans & support',premiumAccess()?'Manage membership':'Plans and activation','upgrade premium payment subscribe code help']
  ]],
  ['App',[
   ['settings','⚙','Settings','Study space and appearance','switch theme dark blue charcoal font size zoom style'],
   ['backup','↻','Backup & recovery','Export or restore study data','import file history save recover'],
   ['offline','▧','Offline study',window.ESAS_WEB?(state.offlineState==='ready'?'Ready offline':'Check offline access'):'Bundled with Android','connection internet sync cache'],
   ['privacy','key','Data & privacy','Storage and account data','security local device'],
   ['app-update','↻','App updates',updates.available||state.updateInfo?'Update available':window.ESAS_WEB?'Web version':version?'Version '+version:'Check for updates','release install android',updates.available||state.updateInfo?1:0],
   ...(!window.NativeBridge||window.ESAS_WEB?[['download-app','▧','Download Android app',publicConfig.apkVersion,'apk install']]:[]),
   ['help','▥','Help & FAQs','Common questions','guide answers support'],
   ['about','ⓘ','About ESAS Reviewer',publicConfig.apkVersion||version||'App information','version']
  ]]
 ];
 if(ownerPreview())tools.unshift(['Owner',[['admin','♛','Owner dashboard','Content, accounts and publication','admin payments codes management']]]);
 return tools;
}
function quickTools(groups){
 const items=groups.flatMap(([,rows])=>rows);
 const saved=get(moreKey(),null),keys=Array.isArray(saved)?saved:['calculator','notes','settings'];
 return [...new Set(keys)].map(id=>items.find(tool=>tool[0]===id)).filter(Boolean).slice(0,4);
}
function more(){
 const groups=toolGroups(),quick=quickTools(groups),editing=state.moreEdit;
 const section=state.moreSection||'All',text=state.moreQuery||'';
 const nickname=state.profileDetails.nickname||state.profileDetails.name||state.profile.name||'Your profile';
 const short={notes:'Notes',scanner:'Scanner','study-details':'Coach','app-update':'Updates',support:'Plans',admin:'Owner',sources:'Sources','owner-messages':'Messages',rank:'Ranked',backup:'Backup',formulas:'Formulas','note-folders':'Folders',tournaments:'Tournament',privacy:'Privacy',offline:'Offline',about:'About',help:'Help','download-app':'Android'};
 function row([id,icon,label,desc,keywords,alert],category){
  const link=['backup','privacy','offline'].includes(id)?`data-settings-link="${id}"`:`data-go="${id}"`;
  const pinned=quick.some(([key])=>key===id);
  return `<div class="tool-entry" data-more-id="${id}" data-match="${esc([label,desc,keywords,category].join(' ').toLowerCase())}">
   <button class="action-row" ${editing?`data-more-pin="${id}" aria-pressed="${pinned}"`:link}>
    ${glyph(icon,{Owner:'amber',Account:'violet',Tools:'cyan',App:'green'}[category]||'blue')}
    <span class="grow"><strong>${esc(label)}</strong><small>${esc(desc)}</small></span>
    ${editing?`<span class="tool-check">${pinned?'✓':'＋'}</span>`:`${alert?'<i class="tool-dot"></i>':''}<span class="chev">›</span>`}
   </button></div>`;
 }
 return `${title('More')}<section class="tool-hub">
 <button class="more-identity" data-go="profile"><span class="portrait-frame">${avatarImage()}</span><span class="grow"><strong>${esc(nickname)}</strong><small>${esc(ownerEligible()?'Verified owner':premiumAccess()?'Premium active':accessLabel(state.accessUntil))}</small></span><span>Profile ›</span></button>
 <div class="tool-head"><h2>Quick access</h2><button class="link-button" data-more-edit>${editing?'Done':'Edit'}</button></div>
 <div class="tool-quick">${quick.map(([id,icon,label])=>`<button ${editing?`data-more-pin="${id}" aria-label="Remove ${esc(label)}"`:`data-more-open="${id}"`}><span>${uiIcon(icon)}${editing?'<b>−</b>':''}</span>${esc(short[id]||label)}</button>`).join('')}</div>
 ${editing?`<div class="tool-head"><small role="status">${quick.length} of 4 shortcuts · Tap to add or remove</small><button class="link-button" data-more-reset>Reset</button></div>`:''}
 <label class="search">${uiIcon('search')}<input data-more-search type="search" aria-label="Find tools and settings" placeholder="Find tools and settings" value="${esc(text)}"></label>
 <div class="rv-tabs tool-tabs" role="group" aria-label="Tool categories">${['All',...groups.map(([name])=>name)].map(name=>`<button data-more-section="${name}" aria-pressed="${section===name}">${name}</button>`).join('')}</div>
 ${groups.map(([name,items])=>`<section class="tool-group" data-more-group="${name}"><h2>${name}</h2>${items.map(item=>row(item,name)).join('')}</section>`).join('')}
 <div class="empty" hidden data-more-empty>No tools found. <button class="link-button" data-more-clear>Clear search</button></div>
 ${editing?'':'<details class="more-signout"><summary>Sign out</summary><button class="btn secondary wide danger-text" data-action="signout">Sign out of this account</button></details>'}
 </section>`;
}
function filterTools(){
 const hub=document.querySelector('.tool-hub');
 if(!hub?.querySelectorAll)return;
 const words=(state.moreQuery||'').toLowerCase().split(/\s+/).filter(Boolean);
 const section=state.moreSection||'All';
 let matches=0;
 for(const group of hub.querySelectorAll('[data-more-group]')){
  let count=0;
  for(const row of group.querySelectorAll('[data-match]')){
   row.hidden=words.some(word=>!row.dataset.match.includes(word));
   if(!row.hidden)count++;
  }
  group.hidden=!count||(section!=='All'&&section!==group.dataset.moreGroup);
  if(!group.hidden)matches+=count;
 }
 hub.querySelector('[data-more-empty]').hidden=matches>0;
 const signout=hub.querySelector('.more-signout');
 if(signout)signout.hidden=words.length>0||!['All','Account'].includes(section);
 for(const tab of hub.querySelectorAll('[data-more-section]'))tab.setAttribute('aria-pressed',String(tab.dataset.moreSection===section));
}
function resetMore(){
 Object.assign(state,{moreSection:'All',moreQuery:'',moreEdit:false,moreScroll:0,noteFilter:'All',noteScope:'',noteOrder:'recent',selectedFolder:'General'});
}
document.addEventListener('input',event=>{
 if(event.target.dataset?.moreSearch===undefined)return;
 state.moreQuery=event.target.value;state.moreSection='All';filterTools();
});
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-more-edit],[data-more-reset],[data-more-section],[data-more-open],[data-more-pin],[data-settings-link],[data-more-clear]');
 if(!el)return;
 event.preventDefault();event.stopImmediatePropagation();
 const d=el.dataset;
 if(d.settingsLink){
  const key=d.settingsLink;
  if(!['backup','offline','privacy','zoom','style','appearance'].includes(key))return;
  go('settings');
  const target=document.querySelector(`[data-settings-section="${key}"]`)||document.querySelector(key==='offline'?'.offline-status-strip':'.theme-options');
  if(target){if(target.tagName==='DETAILS')target.open=true;target.scrollIntoView({block:'start'});}
  return;
 }
 if(state.page!=='more')return;
 if(d.moreSection||d.moreClear!==undefined){
  state.moreSection=d.moreSection||'All';state.moreQuery='';
  document.querySelector('[data-more-search]').value='';filterTools();return;
 }
 if(d.moreOpen){
  document.querySelector(`[data-more-id="${d.moreOpen}"] button`)?.click();return;
 }
 if(d.moreEdit!==undefined){state.moreEdit=!state.moreEdit;state.moreQuery='';state.moreSection='All';}
 if(d.morePin||d.moreReset!==undefined){
  const pins=quickTools(toolGroups()).map(([id])=>id);
  if(d.moreReset!==undefined)pins.splice(0,pins.length,'calculator','notes','settings');
  else if(pins.includes(d.morePin))pins.splice(pins.indexOf(d.morePin),1);
  else if(pins.length<4)pins.push(d.morePin);
  else {showNotice('Remove a shortcut before adding another.','Four shortcuts selected');return;}
  if(!put(moreKey(),pins))return showNotice('Unable to save shortcuts on this device.');
 }
 render();
},true);
function welcome(){return `<div class="welcome"><div class="topbar"><div class="brand"><span class="brand-mark">${brandSymbol}</span> ESAS Reviewer</div><button class="icon-btn" data-action="theme" aria-label="Switch theme">${uiIcon(state.theme==='light'?'☾':'☀')}</button></div><div class="welcome-art"><img class="brand-wordmark" src="./assets/brand/logo-horizontal.png" alt="ESAS Reviewer — Engineering Sciences and Allied Subjects"></div><div class="glass onboarding-card"><div class="stack" role="group" aria-label="Create an account or sign in"><button class="btn wide" data-go="login">Sign in</button><button class="btn secondary wide" data-go="register">Create account</button>${(!window.NativeBridge||window.ESAS_WEB)?'<button class="btn secondary wide" data-go="download-app">Download Android app</button>':''}</div></div></div>`}
function downloadApp(){return `${title('Download Android app','OFFICIAL APK','more')}<div class="glass hero" style="text-align:center"><img src="./assets/brand/app-icon.png" alt="ESAS Reviewer app icon" style="width:96px;height:96px;border-radius:24px"><h2>Download the ESAS Reviewer APK</h2><p class="muted">Official ESAS Reviewer app · ${esc(publicConfig.apkVersion)} · ${esc(publicConfig.minimumAndroid)}</p><a class="btn wide" href="${esc(publicConfig.apkDownloadUrl)}" download="ESAS-Reviewer.apk">Download ESAS Reviewer APK</a><p class="footnote">Your phone may ask you to allow installation from this browser. Only install APK files downloaded from this official page.</p></div>`}
function login(mode='login'){return `${title(mode==='register'?'Create account':mode==='forgot'?'Reset password':'Welcome back','ACCOUNT','welcome')}<div class="glass pad"><div class="notice">Sign in with your ESAS Reviewer account. An account is required. Signed-in learners can study offline.</div><form id="login-form" style="margin-top:18px">${mode==='register'?'<label class="field">Name<input name="name" autocomplete="name" required placeholder="Your name"></label>':''}<label class="field">Email<input name="email" type="email" autocomplete="email" required placeholder="you@example.com"></label>${mode!=='forgot'?'<label class="field">Password<input name="password" type="password" autocomplete="current-password" required placeholder="Enter your password"></label>':''}<button class="btn wide" type="submit">${mode==='forgot'?'Send reset email':mode==='register'?'Continue':'Continue'}</button></form>${mode==='login'?'<div class="row between" style="margin-top:16px"><button class="link-button" data-go="register">Create account</button><button class="link-button" data-go="forgot">Forgot password?</button></div><div class="softline"></div><p class="footnote">Email and password sign-in uses Firebase. Google sign-in is not configured.</p>':mode==='register'?'<button class="link-button" data-go="login">Already have an account?</button>':'<button class="link-button" data-go="login">Back to sign in</button>'}</div>`}
function profile(){return `${title('Profile','ACCOUNT','more')}<div class="glass pad"><div class="row"> <span class="avatar" style="width:56px;height:56px;font-size:1.3rem">${esc(state.profile.name.charAt(0))}</span><div><h2 style="margin:0">${esc(state.profile.name)}</h2><span class="small muted">${ownerPreview()?'Verified owner':'Learner'}</span></div></div><div class="softline"></div><p class="small muted">Account access uses Firebase when signed in. Guest study data remains on this device.</p>${ownerEligible()?'<button class="btn secondary wide" data-go="admin">Open owner dashboard</button>':''}</div>`}
function settings(){return `${title('Settings','','more')}<div class="settings-jumps"><button data-settings-link="appearance">Theme</button><button data-settings-link="zoom">Size</button><button data-settings-link="backup">Backup</button><button data-settings-link="privacy">Privacy</button></div><div class="settings-stack"><section class="glass settings-section"><h2>Study space</h2>${studySpacePicker()}</section><section class="glass settings-section"><h2>Study & account</h2>${accountStatusPanel()}${offlinePanel()}<details class="settings-disclosure" data-settings-section="backup"><summary><span>Backup & recovery<small>Export, restore or recover study data</small></span></summary>${studyRecoveryPanel()}</details></section><section class="glass settings-section"><h2>Appearance</h2>${themePicker()}<details class="settings-disclosure" data-settings-section="zoom"><summary><span>App size<small>${state.personalization.appZoom}% · ${state.personalization.zoomUnlocked?'Unlocked':'Locked'}</small></span></summary>${appZoomSettings(state.personalization)}</details><details class="settings-disclosure" data-settings-section="style"><summary><span>Fonts & style<small>${state.personalization.font==='default'?'Default':esc(state.personalization.font)} font · Flat appearance</small></span></summary><div class="settings-detail-body"><fieldset class="subject-picker"><legend>Font</legend><div class="font-choices">${['default','system','rounded','serif','mono'].map(font=>`<button class="btn secondary" data-font="${font}" aria-pressed="${state.personalization.font===font}">${font==='default'?'Default':font[0].toUpperCase()+font.slice(1)}</button>`).join('')}</div></fieldset><button class="link-button" data-appearance-reset>Restore appearance defaults</button></div></details></section><details class="glass settings-section settings-disclosure privacy-settings" data-settings-section="privacy"><summary><span>Data & privacy<small>How your study data is stored</small></span></summary><p class="small muted">Notes and practice stay on this device. Signed-in submissions use Firestore. Study data does not sync across devices.</p></details></div>`}

function support(){return `${title('Owner & Support','HELP IMPROVE ESAS','more')}<div class="glass hero"><h2>Built for learners, with learners.</h2><p class="small muted">Share an idea, request content or suggest a resource for review.</p></div><div class="section-head"><h2>Submit a resource</h2></div><form id="submission-form" class="glass pad"><label class="field">Resource title<input name="title" required maxlength="100" placeholder="e.g. DC Machines formula guide"></label><label class="field">Category<select name="category"><option>Reviewer</option><option>Quiz</option><option>Notes</option><option>Other</option></select></label><label class="field">Description<textarea name="detail" required placeholder="Describe the content and its source"></textarea></label><label class="field">File name (no attachment)<input name="fileName" type="text" placeholder="Optional: resource.pdf"></label><button class="btn wide" type="submit">Submit for review</button><p class="footnote">The description is submitted for review when signed in. File bytes are not uploaded. Nothing publishes automatically.</p></form><div class="section-head"><h2>Submission status</h2></div>${state.submissions.filter(x=>x.id!=='sample-1').map(x=>`<div class="glass pad row between" style="margin-bottom:8px"><div><strong>${esc(x.title)}</strong><div class="small muted">${esc(x.category)}</div></div>${badge(x.status)}</div>`).join('')||'<p class="small muted">Your submissions will appear here.</p>'}${state.supportEnabled?'<div class="glass pad" style="margin-top:18px;text-align:center"><h3>Voluntary support</h3><p class="small muted">If you wish to support the reviewer project, you can use the owner’s approved GCash QR.</p><img src="./assets/gcash-owner-qr.jpg" alt="Owner GCash support QR" style="width:min(100%,210px);border-radius:15px;display:block;margin:0 auto"><p class="footnote">Optional support. Transfer fees may apply.</p></div>':''}`}
function jsonlImportPanel(){let d=state.importDraft;return `<div class="section-head"><h2>Question import</h2><span class="small muted">${state.publishedCount} owner-published</span></div><div class="glass pad import-panel">${d?`<div class="row between"><div><strong>${d.count} imported for review</strong><div class="small muted">${d.ready||0} draft-ready · ${d.held||0} needs review · ${d.duplicates||0} duplicates skipped</div></div>${badge('Draft')}</div><div class="notice">No upload is published automatically. Open every record to review its prompt, choices, answer, source, and status.</div><button class="btn wide" data-go="content-manager">Review imported questions →</button>`:`<p class="small muted">Choose a JSONL file to validate and place it in the local review queue. Publishing is available only inside each question’s full review form.</p><button class="btn secondary wide" data-native="pickJsonl">Choose and validate JSONL</button>`}</div>`}
function admin(){if(!ownerPreview())return profile();let list=state.submissions.filter(x=>state.adminFilter==='All'||x.status===state.adminFilter);return `${title('Owner dashboard','Verified owner','more')}<div class="notice">You are signed in as the verified owner. Imported questions stay unpublished until you review and publish each record in Content Manager.</div>${jsonlImportPanel()}<div class="stat-row" style="margin:16px 0">${['Pending','Approved','Rejected'].map(t=>`<div class="glass stat"><strong>${state.submissions.filter(s=>s.status===t).length}</strong><span class="small">${t}</span></div>`).join('')}</div><div class="section-head"><h2>Resource submissions</h2></div><div class="chips">${['All','Pending','Approved','Rejected'].map(f=>`<button class="pill ${f===state.adminFilter?'active':''}" data-admin-filter="${f}">${f}</button>`).join('')}</div>${list.map(x=>`<button class="action-row" data-submission="${x.id}">${glyph('▧','cyan')}<span class="grow"><strong>${esc(x.title)}</strong><small>${esc(x.submittedBy)} · ${esc(x.category)}</small></span>${badge(x.status)}</button>`).join('')||'<div class="glass empty">No submissions in this view.</div>'}<div class="section-head"><h2>Owner tools</h2></div><button class="action-row" data-go="content-manager">${glyph('⚙','violet')}<span class="grow"><strong>Content Manager</strong><small>Search, review, edit and publish local questions</small></span><span class="chev">›</span></button>${[['User Management','Accounts and roles'],['Messages & Suggestions','Learner feedback'],['GCash Support Settings','Optional support visibility']].map(([a,b])=>`<button class="action-row" data-admin-tool="${esc(a)}">${glyph('⚙','violet')}<span class="grow"><strong>${a}</strong><small>${b}</small></span><span class="chev">›</span></button>`).join('')}`}
function contentManager(){
  if(!ownerPreview())return accountProfile();
  const folders=managedFolders(state.contentItems);
  const matching=filterManagedQuestions(state.contentItems,{folder:state.contentFolder,search:state.contentSearch});
  const filter=state.contentFilter||'All';
  const list=filter==='All'?matching:matching.filter(q=>q.status===filter);
  const page=ownerSlice(list);
  return `${title('Content Manager','','admin')}
    <div class="row content-actions"><button class="btn grow" data-action="new-content">＋ Add question</button><button class="btn secondary" data-native="pickJsonl">Import JSONL</button></div>
    <p class="small muted">Only published questions with confirmed answers count toward scores.</p>
    <label class="field">Upload folder<select data-owner-folder>${['All uploads',...folders.map(f=>f.name)].map((name,i)=>`<option value="${esc(name)}" ${state.contentFolder===name?'selected':''}>${esc(name)} (${i?folders[i-1].count:state.contentItems.length})</option>`).join('')}</select></label>
    <label class="search owner-search">${uiIcon('search')}<input type="search" aria-label="Search owner questions" placeholder="ID, question, topic or source" data-content-search value="${esc(state.contentSearch)}"></label>
    <div class="owner-statuses" role="group" aria-label="Question status">${['All',...CONTENT_STATUSES].map(status=>`<button data-content-filter="${status}" aria-pressed="${filter===status}">${status} <b>${status==='All'?matching.length:matching.filter(q=>q.status===status).length}</b></button>`).join('')}</div>
    <div class="content-list">${page.rows.map(item=>`<button class="action-row content-row" data-content-id="${esc(item.id)}"><span class="grow"><strong>${esc(item.prompt||'Untitled question')}</strong><small>${esc(item.subjectName||item.subject)} · ${esc(item.topic||'No topic')}</small><small>${esc(item.id)} · ${esc(item.importFolder||item.sourceFile||'Manual entries')}</small></span>${badge(item.status)}</button>`).join('')||'<div class="glass empty">No matching questions.</div>'}</div>${page.footer}`;
}
document.addEventListener('change',event=>{
 if(event.target.hasAttribute?.('data-owner-folder')&&ownerPreview()){
   state.contentFolder=event.target.value;state.ownerPage=0;render();
 }
});
function previewQuestion(form){
  if(!form)return;
  const target=form.querySelector('[data-question-preview]');
  if(!target)return;
  const values=new FormData(form);
  const answer=values.get('answer');
  target.innerHTML='<p>'+esc(values.get('prompt')||'No question yet')+'</p>'+
    ['A','B','C','D'].map((letter,i)=>`<div class="${answer===String(i)?'is-key':''}"><strong>${letter}</strong><span>${esc(values.get('choice'+i)||'—')}</span>${answer===String(i)?uiIcon('✓'):''}</div>`).join('')+
    (answer===''?'<small>Answer unconfirmed</small>':'');
}
function contentEditor(){if(!ownerPreview())return profile();let existing=state.contentItems.find(item=>item.id===state.contentEditId),q=existing||{...blankManagedQuestion(),id:`owner-${Date.now()}`},subjectNames=[...new Set(subjects.map(item=>item.name).concat(state.contentItems.map(item=>item.subjectName).filter(Boolean)))].sort(),topics=[...new Set(subjects.flatMap(item=>item.topics).concat(state.contentItems.map(item=>item.topic).filter(Boolean)))].sort();return `${title(existing?'Review question':'Add question','','content-manager')}<form id="content-form" class="glass pad content-form" data-original-id="${esc(existing?.id||'')}"><div class="row between"><h2>Question</h2>${badge(q.status||'Draft')}</div><label class="field">Question ID<input name="id" required value="${esc(q.id)}" autocomplete="off"></label><label class="field">Question prompt<textarea name="prompt" required>${esc(q.prompt)}</textarea></label><fieldset class="choice-editor"><legend>Four choices <span class="small muted">(intentional blanks are allowed)</span></legend>${[0,1,2,3].map(index=>`<label class="field"><span>Choice ${'ABCD'[index]}</span><input name="choice${index}" value="${esc(q.choices?.[index]??'')}" placeholder="Choice ${'ABCD'[index]}"></label>`).join('')}</fieldset><label class="field">Correct answer<select name="answer"><option value="">Unconfirmed</option>${[0,1,2,3].map(index=>`<option value="${index}" ${q.answer===index?'selected':''}>${'ABCD'[index]}</option>`).join('')}</select></label><details class="question-preview"><summary>Preview question</summary><div data-question-preview></div></details><label class="field">Explanation<textarea name="explanation">${esc(q.explanation||'')}</textarea></label><label class="field">Formula<input name="formula" value="${esc(q.formula||'')}" placeholder="Optional formula"></label><h2>Subject &amp; source</h2><label class="field">Subject<input name="subjectName" list="content-subjects" required value="${esc(q.subjectName||'')}" placeholder="Select or create a subject"><datalist id="content-subjects">${subjectNames.map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist></label><label class="field">Topic<input name="topic" list="content-topics" required value="${esc(q.topic||'')}" placeholder="Select or create a topic"><datalist id="content-topics">${topics.map(topic=>`<option value="${esc(topic)}"></option>`).join('')}</datalist></label><label class="field">Type<select name="type">${['Terminology','Solving'].map(type=>`<option ${q.type===type?'selected':''}>${type}</option>`).join('')}</select></label><label class="field">Source<input name="sourceFile" value="${esc(q.sourceFile||'')}" placeholder="Book, exam, or file name"></label><label class="field">JSON upload folder<input name="importFolder" value="${esc(q.importFolder||'Manual entries')}" readonly></label><div class="form-grid"><label class="field">Source page<input name="pdfPage" type="number" min="0" value="${esc(q.pdfPage||0)}"></label><label class="field">Question number<input name="number" type="number" min="1" value="${esc(q.number||1)}"></label></div><label class="field">Section<input name="section" value="${esc(q.section||'Owner content')}"></label><label class="field">Answer/source note<textarea name="sourceNote">${esc(q.sourceNote||'')}</textarea></label><input type="hidden" name="sourceId" value="${esc(q.sourceId||'owner-import')}"><div class="content-save-actions"><button class="btn secondary" type="submit" name="submitStatus" value="Draft">Save draft</button><button class="btn secondary" type="submit" name="submitStatus" value="Needs Review">Needs review</button><button class="btn" type="submit" name="submitStatus" value="Published">Publish</button><button class="btn danger" type="submit" name="submitStatus" value="Rejected">Reject</button></div><p class="footnote">Publish makes this question available to learners.</p></form>`}
function submissionDetail(){if(!ownerPreview())return profile();let x=state.submissions.find(s=>s.id===state.submissionId);if(!x)return admin();return `${title('Submission','OWNER REVIEW','admin')}<div class="glass pad"><div class="row between"><span class="tag">${esc(x.category)}</span>${badge(x.status)}</div><h2 style="margin-top:17px">${esc(x.title)}</h2><p class="muted">${esc(x.detail)}</p><p class="small muted">Submitted by ${esc(x.submittedBy)}${x.fileName?' · Listed file: '+esc(x.fileName):''}</p><div class="notice">Only the description and listed filename are available here. Check source rights and content before any later publication.</div><div class="row" style="flex-wrap:wrap;margin-top:17px"><button class="btn" data-status="Approved">Approve</button><button class="btn secondary" data-status="Rejected">Reject</button><button class="btn secondary" data-status="Changes requested">Request changes</button></div></div>`}
function reviewQuestions(){
 if(state.rvList){
  const accessible=new Map(visibleQuestionBank().map(q=>[q.id,q]));
  return state.rvList.map(id=>accessible.get(id)).filter(Boolean);
 }
 return visibleQuestionBank().filter(q=>(state.subject===null||q.subject===state.subject)&&(!state.reviewSource||q.sourceId===state.reviewSource)&&(state.reviewTopic==='All'||q.topic===state.reviewTopic))}
function questionSourceFolders(){const folders=sourceQuestionFolders(visibleQuestionBank(),state.subject,sourceRegistry),ids=new Set(folders.map(f=>f.id));return `${title('Source folders',subject(state.subject).name,'subject')}${!fullAccess()?'<div class="notice">Free access shows the available questions in each source.</div>':''}${sourceTreeMarkup(sourceRegistry.filter(s=>ids.has(s.id)),s=>`<button class="action-row" data-review-source="${esc(s.id)}">${glyph('▧','cyan')}<span class="grow"><strong>${esc(s.title)}</strong><small>${folders.find(f=>f.id===s.id).count} questions · Open source</small></span><span>›</span></button>`)||'<div class="glass empty">No source questions available.</div>'}`}

function accessQuestionLibrary(){const qs=reviewQuestions(),i=Math.max(0,Math.min(state.reviewIndex,qs.length-1)),q=qs[i],source=sourceIndex.get(q?.sourceId);return `${title('Question bank',source?.title||subject(state.subject).name,state.rvReturn||(state.subject===null?'reviewer':'question-sources'))}${q?`<div class="rv-line"><span>Question ${i+1} of ${qs.length}</span><button class="link-button" data-action="bookmark-review">${state.bookmarks.includes(q.id)?'★ Saved':'☆ Bookmark'}</button></div><div class="rv-line rv-reader"><small>${esc(q.topic)} · ${esc(q.type)}${isScorableQuestion(q)?'':' · Review only'}</small>
 <label>Jump to <input type="number" inputmode="numeric" min="1" max="${qs.length}" data-rv-jump value="${i+1}"></label></div>
 <div class="glass pad source-question-card"><h2>${esc(q.prompt)}</h2><button class="link-button" data-question-note="${esc(q.id)}">Create note about this question</button>${questionMediaHtml(q)}${q.choices.map((c,j)=>`<div class="choice"><span class="choice-letter">${'ABCD'[j]}</span><span>${esc(c)}</span></div>`).join('')}<button class="btn secondary wide" data-action="reveal-review">${state.reviewReveal?'Hide answer':'Show answer'}</button>${state.reviewReveal?((q.quality!=='ready'||!isScorableQuestion(q))?'<p>Answer pending review.</p>':`<p><strong>Answer: ${'ABCD'[q.answer]} · ${esc(q.choices[q.answer])}</strong></p><p class="small muted">${esc(q.answerSource||'')}${sourceNote(q)?` · ${esc(sourceNote(q))}`:''}</p>`):''}</div><button class="source-inline-link" data-source-details="${esc(q.sourceId)}">${esc(source?.title||q.sourceId)} · PDF page ${esc(q.pdfPages?.join('–')||q.pdfPage||'Not recorded')}</button><div class="row"><button class="btn secondary grow" data-review-nav="prev" ${i===0?'disabled':''}>← Previous</button><button class="btn grow" data-review-nav="next" ${i===qs.length-1?'disabled':''}>Next →</button></div>`:'<div class="glass empty">No available questions.</div>'}`}

function accountLogin(mode='login'){return `${title(mode==='register'?'Create account':mode==='forgot'?'Reset password':'Sign in','','welcome')}<div class="glass pad account-entry"><form id="login-form">${mode==='register'?`${portraitPicker(true)}<label class="field">Full name<input name="name" maxlength="80" pattern=".*\\S.*" autocomplete="name" required></label>`:''}<label class="field">Email<input name="email" type="email" autocomplete="email" required></label>${mode!=='forgot'?`<label class="field">Password<input name="password" type="password" minlength="6" autocomplete="${mode==='register'?'new-password':'current-password'}" required></label>`:''}${mode==='register'?'<label class="field">Confirm password<input name="confirmPassword" type="password" minlength="6" autocomplete="new-password" required></label>':''}<button class="btn wide" type="submit">${mode==='forgot'?'Send reset email':mode==='register'?'Create account':'Sign in'}</button></form>${mode==='login'?'<div class="row between"><button class="link-button" data-go="register">Create account</button><button class="link-button" data-go="forgot">Forgot password?</button></div>':`<button class="link-button" data-go="login">Back to sign in</button>`}</div>`}
let pendingPortrait=null;
const avatarKey=uid=>'avatar.'+uid;
function avatarChoice(){
  return state.nativeUid?get(avatarKey(state.nativeUid),''):'';
}
function avatarImage(choice=avatarChoice()){
  if(presetIds.includes(choice))return portrait(choice);
  const d=state.profileDetails;
  if(choice!=='initial'&&d.photoData)return `<img src="${esc(d.photoData)}" alt="">`;
  return esc(Array.from(d.nickname||d.name||state.profile.name||'G')[0].toUpperCase());
}
function portraitPicker(register=false){
  const selected=register?'fox':avatarChoice();
  const options=register?presetIds:[...presetIds,'initial',...(state.profileDetails.photoData?['photo']:[])];
  const active=options.includes(selected)?selected:state.profileDetails.photoData?'photo':'initial';
  return `<fieldset class="portrait-picker"><legend>Avatar</legend><div class="portrait-grid">
    ${options.map(id=>`<label><input type="radio" name="portrait" aria-label="${id==='initial'?'Initial':id==='photo'?'My photo':id}" value="${id}" ${id===active?'checked':''}><span class="portrait-frame" title="${id==='initial'?'Initial':id}">${avatarImage(id)}</span></label>`).join('')}
  </div></fieldset>`;
}
document.addEventListener('change',event=>{
  const input=event.target;
  if(!input.matches?.('.portrait-picker input')||input.form?.id==='login-form'||!state.nativeUid)return;
  if(!put(avatarKey(state.nativeUid),input.value)){
    showNotice('Could not save this avatar on your device.','Profile');return;
  }
  document.querySelectorAll('[data-avatar-preview]').forEach(node=>node.innerHTML=avatarImage());
});
function accountProfile(){
  const d=state.profileDetails,name=d.name||state.profile.name||'';
  const summary=studyOverview(spaceBank(),spaceQuizLibrary(),recordSpace(state.session)===state.studySpace?state.session:null);
  const disabled=state.nativeUid?'':'disabled';
  return `${title('Profile','','more')}
    <div class="account-layout"><section class="glass identity-panel">
      <div class="identity-head"><span class="portrait-frame" data-avatar-preview>${avatarImage()}</span>
        <div><h2>${esc(d.nickname||name)}</h2><small>${esc(state.profile.email||'Guest')}</small>
        <div class="identity-plan">${ownerEligible()?'Verified owner':esc(accessLabel(state.accessUntil))}</div></div>
      </div>
      <div class="identity-stats"><button data-go="study-details"><strong>${summary.answered.toLocaleString()}</strong>Answered</button>
        <button data-go="study-details"><strong>${summary.accuracy===null?'—':summary.accuracy+'%'}</strong>Accuracy</button>
        <button data-go="quiz"><strong>${spaceQuizLibrary().length}</strong>Quizzes</button></div>
      <details class="portrait-editor"><summary>Change picture</summary>
        ${portraitPicker()}<button type="button" class="link-button" data-native="pickProfilePhoto" ${disabled}>Upload photo</button>
      </details>
    </section>
    <form id="profile-form" class="glass identity-fields">
      <h2>Personal details</h2>
      <label class="field">Full name<input name="name" autocomplete="name" value="${esc(name)}" maxlength="80" pattern=".*\\S.*" required></label>
      <label class="field">Nickname<input name="nickname" autocomplete="nickname" value="${esc(d.nickname||'')}" maxlength="50"></label>
      <div class="identity-pair"><label class="field">Age<input name="age" type="number" inputmode="numeric" min="13" max="120" value="${esc(d.age||'')}"></label>
      <label class="field">Profession<input name="profession" value="${esc(d.profession||'')}" maxlength="60" autocomplete="organization-title"></label></div>
      <h2>Contact</h2>
      <label class="field">Email<input type="text" value="${esc(state.profile.email||'Guest account')}" readonly></label>
      <label class="field">Phone number<input name="phone" type="tel" autocomplete="tel" value="${esc(d.phone||'')}" maxlength="30"></label>
      <label class="field">Address<input name="address" autocomplete="street-address" value="${esc(d.address||'')}" maxlength="180"></label>
      <button class="btn wide" ${disabled}>Save profile</button>
    </form>
    <section class="glass account-links">
      ${ownerEligible()?`<button class="action-row" data-action="toggle-owner">${uiIcon('♛')}<strong class="grow">Switch to ${ownerPreview()?'learner':'owner'} dashboard</strong>›</button>`:state.nativeUid?'<button class="action-row" data-go="support">'+uiIcon('card')+'<strong class="grow">Membership &amp; support</strong>›</button>':''}
      <button class="action-row" data-go="settings">${uiIcon('⚙')}<strong class="grow">Settings</strong>›</button>
      <button class="action-row danger-text" data-action="signout"><strong>Sign out</strong></button>
    </section></div>`;
}

function rankPage(){let history=get('quizHistory',[]),total=history.reduce((sum,x)=>sum+Number(x.total||0),0),correct=history.reduce((sum,x)=>sum+Number(x.correct||0),0),percent=total?Math.round(correct/total*100):0,personal=rankForPercent(percent),rows=state.leaderboard.length?state.leaderboard:[{uid:state.nativeUid||'local',name:state.profileDetails.name||state.profile.name||'Learner',bestPercent:percent,rank:personal,attempts:history.length}];return `${title('Rank & Leaderboard','PROGRESS RANKS','home')}<div class="glass hero rank-hero"><div class="eyebrow">YOUR CURRENT RANK</div><div class="rank-badge">${personal}</div><h2>${percent}% overall accuracy</h2><p class="small muted">Ranks progress from E, D, C, B, A, S, SS to SSS.</p></div><div class="section-head"><h2>Leaderboard</h2><span class="small muted">Best quiz score</span></div>${rows.map((row,index)=>`<div class="action-row leaderboard-row"><span class="leader-position">${index+1}</span><span class="grow"><strong>${esc(row.name||'Learner')}</strong><small>${Number(row.attempts||0)} attempt${Number(row.attempts||0)===1?'':'s'}</small></span><span class="rank-chip">${esc(row.rank||rankForPercent(Number(row.bestPercent||0)))}</span><strong>${Math.round(Number(row.bestPercent||0))}%</strong></div>`).join('')||'<div class="glass empty">Complete a quiz to enter the leaderboard.</div>'}`}
function paidQuizSetup(){let pool=availableQuestions(),s=state.quizSetup,availableSubjects=subjects.filter(x=>pool.some(q=>q.subject===x.id)),selected=normalizeSelectedSubjects(s.subjects??s.subject,availableSubjects.map(x=>x.id)),availableSources=sourceRegistry.filter(x=>pool.some(q=>q.sourceId===x.id)),selectedSources=normalizeSelectedSources(s.sources??s.source,availableSources.map(x=>x.id));s.subjects=selected;s.sources=selectedSources;delete s.subject;delete s.source;let matches=filterQuizQuestions(pool,s),sourceSet=new Set(selectedSources),countFor=id=>pool.filter(q=>q.subject===id&&sourceSet.has(q.sourceId)&&(s.type==='All'||q.type===s.type)).length,allSources=selectedSources.length===availableSources.length;return `${title(state.quizCategory,'QUIZ SETUP','quiz')}<div class="glass pad">${!fullAccess()?'<div class="notice">Free access includes up to 40 questions per subject, refreshed every Friday.</div>':''}<fieldset class="subject-picker"><legend>Subjects</legend><div class="subject-option-grid">${availableSubjects.map(x=>{let active=selected.includes(x.id);return `<button type="button" class="subject-option ${active?'selected':''}" data-quiz-subject="${x.id}"><span><strong>${esc(x.name)}</strong><small>${countFor(x.id)} available</small></span><span class="subject-check">${active?'✓':'＋'}</span></button>`}).join('')}</div></fieldset><fieldset class="subject-picker"><legend>Sources</legend><button type="button" class="subject-option all ${allSources?'selected':''}" data-quiz-source="all"><span><strong>All sources</strong><small>${pool.length} accessible questions</small></span><span class="subject-check">${allSources?'✓':'＋'}</span></button><div class="source-option-list">${availableSources.map(x=>{let active=selectedSources.includes(x.id),count=pool.filter(q=>q.sourceId===x.id).length;return `<button type="button" class="subject-option ${active?'selected':''}" data-quiz-source="${x.id}"><span><strong>${esc(x.title)}</strong><small>${count} available</small></span><span class="subject-check">${active?'✓':'＋'}</span></button>`}).join('')}</div></fieldset><div class="notice quiz-availability"><strong>${selected.length} subject${selected.length===1?'':'s'} · ${selectedSources.length} source${selectedSources.length===1?'':'s'} · ${matches.length} matching questions</strong></div>${quizTypePicker()}<label class="field">Number<select id="quiz-count">${[5,10,20,40,80,100].map(n=>`<option value="${n}" ${s.count===n?'selected':''}>Up to ${n}</option>`).join('')}</select></label><div class="switch-row"><div><strong>Practice mode</strong><div class="small muted">Show correct and incorrect answers immediately</div></div><button class="toggle ${s.practice?'on':''}" data-action="practice-toggle" aria-label="Toggle practice mode"></button></div><button class="btn wide" data-action="start-quiz" ${matches.length?'':'disabled'}>Start quiz →</button></div>`}
function accessSupport(){let signed=!!state.nativeUid;return `${topbar('Upgrade','home')}<div class="eyebrow">INVEST IN YOUR NEXT STEP</div><h1 class="upgrade-title">A plan for your progress.</h1><p class="muted">Upgrade your access and get the most out of ESAS Reviewer.</p><div class="plans-layout">${planCards()}</div>${publicConfig.manualFacebookActivation===true?facebookActivationPanel({facebookUrl:state.config.facebookPageUrl,email:state.profile.email,price:state.selectedPlan==='premium'?199:99}):paymentPanel({enabled:state.supportEnabled,automatic:publicConfig.automaticPaymentsEnabled===true&&state.config.qrphEnabled===true,signedIn:signed,nativeAvailable:!!window.NativeBridge,busy:!!state.qrphBusy,price:state.selectedPlan==='premium'?199:99,qrData:state.config.gcashQrData,showName:state.config.showGcashName,displayName:state.config.gcashDisplayName})}<div class="section-head"><h2>Payment status</h2></div>${state.payments.map(p=>`<div class="glass pad row between"><span>${esc(p.reference)} · ${p.status==='Pending'?(p.provider==='paymongo'?'Awaiting QR Ph payment':'Pending · allow at least 12 hours for confirmation'):p.status==='Paid'?'Payment confirmed':p.status}</span>${badge(p.status)}</div>`).join('')||'<p class="small muted">No payment requests yet.</p>'}<div class="section-head"><h2>Activation code</h2></div><form id="activation-form" class="glass pad"><label class="field">One-time code<input name="code" required maxlength="40"></label><button class="btn wide" ${signed?'':'disabled'}>Activate</button></form><div class="section-head"><h2>Upload PDF</h2></div><form id="submission-form" class="glass pad"><label class="field">Title<input name="title" required maxlength="100"></label><label class="field">Category<select name="category"><option>Reviewer PDF</option><option>Suggestion</option><option>Other</option></select></label><label class="field">Description<textarea name="detail" required maxlength="4000"></textarea></label><button type="button" class="btn secondary wide" data-native="pickResourcePdf">${state.pickedResourceName?'Selected: '+esc(state.pickedResourceName):'Choose PDF'}</button><button class="btn wide" ${signed?'':'disabled'}>Upload for review</button><p class="footnote">Approval grants three days of full access once. Upload only material you may legally distribute.</p></form>${state.submissions.filter(x=>x.id!=='sample-1').map(x=>`<div class="glass pad"><div class="row between"><strong>${esc(x.title)}</strong>${badge(x.status)}</div>${x.reviewMessage?`<p>${esc(x.reviewMessage)}</p>`:''}${x.rewardGranted?'<p>Three-day access granted.</p>':''}</div>`).join('')}${signed&&(!ownerEligible()||ownerPreview())?`<button class="action-row" data-go="${ownerPreview()?'owner-messages':'messages'}">${glyph('message')}<strong class="grow">Messages</strong>›</button>`:''}`}
function paymentAlert(){const count=pendingManualPayments(state.payments).length;return ownerPreview()&&count?`<button class="action-row" data-go="payment-management" role="status"><span class="grow"><strong>🔔 ${count} payment submission${count===1?'':'s'} awaiting review</strong><small>Verify the transfer, then approve 30 days after the 12-hour wait.</small></span><span>›</span></button>`:''}
const ownerIcons={'content-manager':'▥','user-management':'people','payment-management':'card','activation-codes':'key','owner-messages':'message','app-settings':'⚙','source-organizer':'folder','tournament-settings':'🏆'};
function ownerDashboard(){
  if(!ownerPreview())return accountProfile();
  const unread=conversationRows().reduce((n,row)=>n+row.unread.length,0);
  const review=state.contentItems.filter(q=>q.status==='Needs Review').length;
  const pending=pendingManualPayments(state.payments).length;
  const codes=state.activationCodes.filter(c=>activationStatus(c)==='ready').length;
  const submissions=state.submissions.filter(row=>row.status==='Pending');
  const live=state.tournamentStatus?.tournament?.status==='live';
  const tools=[
    ['content-manager','Content Manager',review?review+' to review':'Questions & imports',review],
    ['source-organizer','Organize sources','Folders & order'],
    ['user-management','User Management','Accounts & access'],
    ['owner-messages','Messages',unread?unread+' unread':'Inbox & suggestions',unread],
    ['payment-management','Payments',pending?pending+' pending':'Subscriptions',pending],
    ['activation-codes','Activation codes',codes?codes+' ready':'Create & manage'],
    ['tournament-settings','Tournaments',live?'Live':'Setup & rewards',live],
    ['app-settings','App settings','GCash & updates']
  ];
  const files=state.pdfAll?state.submissions:submissions;
  return `${title('Owner dashboard','','more')}
    <section class="owner-overview">${[['questions',spaceBank().length,'Questions'],['sources',spaceSources().length,'Sources'],['review',spaceBank().filter(awaitingReview).length,'Awaiting review']].map(([mode,count,label])=>`<button class="owner-inventory-total" data-owner-inventory="${mode}" aria-label="View ${count} ${label.toLowerCase()}"><strong>${count.toLocaleString()}</strong><span>${label}</span></button>`).join('')}</section>
    <div class="section-head"><h2>Owner tools</h2><button class="link-button" data-action="toggle-owner">Switch to learner</button></div>
    <div class="owner-grid">${tools.map(([id,label,info,attention])=>`<button data-go="${id}" ${id==='payment-management'&&pending?`aria-label="Payments, ${pending} payment submission${pending===1?'':'s'} awaiting review"`:''}>${glyph(ownerIcons[id])}<strong>${label}</strong><small class="${attention?'attention':''}">${info}</small></button>`).join('')}</div>
    <div class="section-head"><h2>PDF submissions</h2><button class="link-button" data-owner-pdfs>${state.pdfAll?'Pending ('+submissions.length+')':'All ('+state.submissions.length+')'}</button></div>
    ${files.map(x=>`<button class="action-row" data-submission="${esc(x.id)}"><span class="grow"><strong>${esc(x.title)}</strong><small>${esc(x.submittedBy)}</small></span>${badge(x.status)}</button>`).join('')||'<p class="small muted">'+(state.pdfAll?'No submissions.':'No pending PDFs.')+'</p>'}`;
}
function ownerSlice(list){
  const pages=Math.max(1,Math.ceil(list.length/20)),index=Math.min(pages-1,Math.max(0,state.ownerPage||0));
  return {rows:list.slice(index*20,index*20+20),footer:pages===1?'':`<nav class="code-pagination" aria-label="Results"><button class="btn secondary" data-owner-page="${index-1}" ${index?'':'disabled'}>Previous</button><span>${index+1} / ${pages}</span><button class="btn secondary" data-owner-page="${index+1}" ${index+1<pages?'':'disabled'}>Next</button></nav>`};
}
function ownerSearch(key,label,value){
  return `<label class="search owner-search">${uiIcon('search')}<input type="search" data-owner-query="${key}" aria-label="${label}" placeholder="${label}" value="${esc(value||'')}"></label>`;
}
function paymentManagement(){
  const query=(state.paymentQuery||'').trim().toLowerCase(),status=state.paymentFilter||'All';
  const matches=state.payments.filter(p=>[p.name,p.email,p.uid,p.reference].some(v=>String(v||'').toLowerCase().includes(query)));
  const rows=matches.filter(p=>status==='All'||p.status===status).sort((a,b)=>Number(b.status==='Pending')-Number(a.status==='Pending')||b.createdAt-a.createdAt);
  const page=ownerSlice(rows);
  return `${title('Payments & Subscriptions','','admin')}
    ${ownerSearch('paymentQuery','Name, email, ID or reference',state.paymentQuery)}
    ${filters('payment',['All','Pending','Approved','Rejected'].map(k=>[k,k]),status)}
    <div class="section-head"><h2>${rows.length} payment${rows.length===1?'':'s'}</h2><button class="link-button" data-action="refresh-payment">Refresh status</button></div>
    <p class="small muted">Verify the transfer in your payment account. Manual approval opens 12 hours after submission.</p>
    <div class="owner-list">${page.rows.map(p=>{
      const review=paymentReviewState(p),manual=p.status==='Pending'&&!p.provider;
      return `<article class="glass pad payment-record">
        <div class="row between"><strong>${esc(p.name||p.email||'Account')}</strong>${badge(p.status)}</div>
        ${p.name&&p.email?`<small>${esc(p.email)}</small>`:''}
        <p>₱${esc(p.amount)} · ${p.product===EXAM_PRODUCT?'Printable exams':'30-day access'}</p>
        <p class="reference-line">Reference <strong>${esc(p.reference||'Unavailable')}</strong></p>
        ${p.createdAt?`<small>Submitted ${esc(new Date(p.createdAt).toLocaleString())}</small>`:''}
        ${manual?`<p class="small muted">${review.canApprove?'Ready for verification':review.eligibleAt?'Can confirm from '+esc(new Date(review.eligibleAt).toLocaleString()):'Submission time unavailable. Cannot approve this payment.'}</p>
        <button class="btn wide" data-payment="${esc(p.id)}" data-payment-status="Approved" ${review.canApprove?'':'disabled'}>${p.product===EXAM_PRODUCT?'Confirm payment + unlock exams':'Confirm payment + 30 days'}</button>
        <button class="link-button danger-text" data-payment="${esc(p.id)}" data-payment-status="Rejected">Reject</button>`:''}
      </article>`;
    }).join('')||'<div class="glass empty">No matching payments.</div>'}</div>${page.footer}`;
}
function appSettings(){
  const c=state.config;
  return `${title('GCash & Updates','','admin')}<form id="settings-form" class="owner-list">
    <section class="glass pad"><h2>Payment settings</h2>
      <label class="switch-row">Show GCash<input name="gcashEnabled" type="checkbox" ${state.supportEnabled?'checked':''}></label>
      <label class="field">30-day price (₱)<input name="monthlyPrice" type="number" min="1" required value="${esc(c.monthlyPrice)}"></label>
      <label class="field">Facebook Page or Messenger URL<input name="facebookPageUrl" type="url" value="${esc(c.facebookPageUrl||'')}" placeholder="https://www.facebook.com/your-page"></label>
      <label class="switch-row">Show display name<input name="showGcashName" type="checkbox" ${c.showGcashName?'checked':''}></label>
      <label class="field">GCash display name<input name="gcashDisplayName" value="${esc(c.gcashDisplayName||'')}"></label>
      <button type="button" class="btn secondary wide" data-native="pickGcashQr">Replace GCash QR</button>
      <p class="small muted">Automatic QR Ph payments are disabled.</p>
    </section>
    <section class="glass pad"><h2>Android update</h2>
      <div class="owner-pair"><label class="field">Version code<input name="latestVersionCode" type="number" min="3" required value="${esc(c.latestVersionCode)}"></label>
      <label class="field">Version name<input name="latestVersionName" required value="${esc(c.latestVersionName)}"></label></div>
      <label class="field">APK URL<input name="updateUrl" type="url" required value="${esc(c.updateUrl||'')}"></label>
      <label class="field">Release notes<textarea name="releaseNotes" rows="5">${esc(c.releaseNotes||'')}</textarea></label>
    </section><button class="btn wide">Save settings</button></form>`;
}
function ownerSubmission(){if(!ownerPreview())return accountProfile();let x=state.submissions.find(s=>s.id===state.submissionId);if(!x)return ownerDashboard();return `${title('Submission','OWNER REVIEW','admin')}<div class="glass pad"><h2>${esc(x.title)}</h2><p>${esc(x.detail)}</p><p class="small muted">${esc(x.submittedBy)} · ${esc(x.fileName)}</p>${x.storagePath?`<button class="btn secondary wide" data-download-submission="${esc(x.id)}">Download uploaded PDF</button>`:''}<label class="field">Review message<textarea id="review-message" maxlength="1000"></textarea></label><div class="row"><button class="btn" data-status="Approved">Approve + 3 days</button><button class="btn secondary" data-status="Rejected">Reject</button><button class="btn secondary" data-status="Changes requested">Request changes</button></div></div>`}
// Search never removes source inputs from the saved arrangement.
function filterSourceEditors(){
  const root=document.querySelector('#source-organizer-form');
  if(!root)return;
  const query=(state.organizerQuery||'').trim().toLowerCase();
  let count=0;
  for(const card of root.querySelectorAll('.source-editor')){
    const path=card.querySelector('[data-organizer-path]');
    card.hidden=!!query&&![path.value,path.dataset.organizerPath,card.querySelector('strong').textContent].some(text=>text.toLowerCase().includes(query));
    if(!card.hidden)count++;
  }
  for(const folder of root.querySelectorAll('.source-tree-folder')){
    folder.hidden=!!query&&!folder.querySelector('.source-editor:not([hidden])');
    const toggle=folder.querySelector('[data-source-expand]');
    const open=!!query||state.sourceExpanded.has(toggle.dataset.sourceExpand);
    toggle.disabled=!!query;
    toggle.setAttribute('aria-expanded',String(open));
    toggle.firstElementChild.textContent=open?'⌄':'›';
    folder.querySelector('.source-tree-children').hidden=!open;
  }
  root.querySelector('[data-source-count]').textContent=count+' of '+sourceRegistry.length+' sources';
}
function tournamentEstimate(form){
  const f=new FormData(form),subjects=f.getAll('subjects');
  const count=Number(f.get('count')),days=String(f.get('rewards')).split(',').map(x=>Number(x.trim()));
  const wins=Number(f.get('winnerCount')),duration=Number(f.get('durationMinutes'));
  const error=!String(f.get('title')).trim()?'Enter a title.':!subjects.length?'Select at least one subject.':
    days.length!==wins||days.some(n=>!Number.isInteger(n)||n<1||n>365)?'Enter one reward of 1–365 days per winner.':'';
  const summary=form.querySelector('[data-event-summary]');
  summary.textContent=error||count+' questions · '+subjects.length+' subjects · '+days.reduce((n,v)=>n+v,0)+' reward days · '+(duration%1440===0?duration/1440+' days':duration+' min');
  summary.classList.toggle('danger-text',!!error);
  return !error;
}
function ownerEditedForm(){
  if(!ownerPreview())return;
  const form=document.querySelector('#settings-form, #tournament-form, #content-form');
  if(!form||form.closest('[data-page]')?.dataset.page!==state.page)return;
  const edits=Array.from(form.elements).filter(el=>el.dataset.ownerEdited==='1'||el.name==='id');
  const preview=form.querySelector('.question-preview')?.open;
  const uid=state.nativeUid;
  return ()=>{
    const next=document.getElementById(form.getAttribute('id'));
    if(!next||uid!==state.nativeUid||!ownerPreview()||next.dataset.originalId!==form.dataset.originalId)return;
    for(const field of edits){
      const input=Array.from(next.elements).find(el=>el.name===field.name&&el.type===field.type&&(!['checkbox','radio'].includes(el.type)||el.value===field.value));
      if(!input)continue;
      if(['checkbox','radio'].includes(field.type))input.checked=field.checked;
      else input.value=field.value;
      input.dataset.ownerEdited='1';
    }
    if(preview)next.querySelector('.question-preview').open=true;
  };
}
document.addEventListener('input',event=>{
  if(!ownerPreview())return;
  const input=event.target,form=input.form;
  if(form&&['settings-form','tournament-form','content-form'].includes(form.getAttribute('id'))&&input.name){
    input.dataset.ownerEdited='1';
    if(form.id==='tournament-form')tournamentEstimate(form);
    if(form.getAttribute('id')==='content-form')previewQuestion(form);
  }
  if(input.hasAttribute?.('data-organizer-path'))state.sourceOrgDraft=collectSourceOrganization();
  const key=input.dataset.ownerQuery;
  if(!['paymentQuery','organizerQuery'].includes(key))return;
  state[key]=input.value;
  if(key==='organizerQuery'){filterSourceEditors();return;}
  state.ownerPage=0;
  const pos=input.selectionStart;
  render();
  const next=document.querySelector('[data-owner-query="paymentQuery"]');
  next?.focus({preventScroll:true});next?.setSelectionRange(pos,pos);
});
document.addEventListener('click',event=>{
  if(!ownerPreview())return;
  const button=event.target.closest('[data-owner-page],[data-owner-pdfs],[data-payment-filter],[data-access-filter],[data-source-open],[data-subject-check],[data-duration-choice]');
  if(!button)return;
  const d=button.dataset;
  if(d.durationChoice||d.subjectCheck){
    const form=button.form;
    if(d.durationChoice){
      form.elements.durationMinutes.value=d.durationChoice;
      form.elements.durationMinutes.dataset.ownerEdited='1';
    }else for(const input of form.querySelectorAll('[name=subjects]')){
      input.checked=d.subjectCheck==='all';input.dataset.ownerEdited='1';
    }
    tournamentEstimate(form);return;
  }
  if(d.ownerPdfs!==undefined)state.pdfAll=!state.pdfAll;
  if(d.sourceOpen){
    state.sourceOrgDraft=collectSourceOrganization();
    state.organizerQuery='';
    state.sourceExpanded=new Set(d.sourceOpen==='all'?Array.from(document.querySelectorAll('[data-source-expand]'),el=>el.dataset.sourceExpand):[]);
  }
  if(d.paymentFilter)state.paymentFilter=d.paymentFilter;
  if(d.accessFilter)state.accessFilter=d.accessFilter;
  state.ownerPage=Number(d.ownerPage)||0;
  render();
  if(d.ownerPage!==undefined)document.querySelector('.owner-list, .content-list, .user-list')?.scrollIntoView({block:'start'});
});
function ownerAccountLabel(uid){const user=state.users.find(u=>u.uid===uid);return user?.email||user?.name||uid;}
function confirmOwnerChange(message,kind,id,value){
  if(ownerPreview())askConfirmation(message,{type:'owner-change',kind,id,value,uid:state.nativeUid});
}
document.addEventListener('click',event=>{
  const pending=state.confirmAction;
  if(pending?.type!=='owner-change'||!event.target.closest('[data-action="confirm-ok"]'))return;
  event.preventDefault();event.stopImmediatePropagation();
  state.confirmAction=null;state.overlay=null;state.notice=null;
  if(!ownerPreview()||pending.uid!==state.nativeUid)return;
  const {kind,id,value}=pending;
  if(kind==='payment'){
    const payment=state.payments.find(p=>p.id===id);
    if(!payment||payment.status!=='Pending'||payment.provider||(value==='Approved'&&!paymentReviewState(payment).canApprove)){
      showNotice('Payment status changed. Refresh the list.','Payments');return;
    }
    NativeBridge.reviewPayment(id,value);
  }else if(kind==='code')NativeBridge.revokeActivationCode(id);
  else if(kind==='plan')NativeBridge.tournamentCall(JSON.stringify({action:'activatePlan',uid:id,plan:value}));
  else if(kind==='days')NativeBridge.grantAccess(id,value);
  render();
},true);

function userManagement(){
  const hasAccess=u=>u.uid===state.nativeUid||String(u.email||'').toLowerCase()===OWNER_PREVIEW_EMAIL||Math.max(Number(u.accessUntil||0),Number(u.premiumUntil||0))>Date.now();
  const filter=state.accessFilter||'All';
  const users=filterUsers(state.users,state.userSearch).filter(u=>!state.onlineOnly||Number(u.lastSeenAt)>Date.now()-300000).filter(u=>filter==='All'||(filter==='Full'?hasAccess(u):!hasAccess(u)));
  const active=state.users.filter(hasAccess).length,page=ownerSlice(users);
  const latestPayment=new Map();
  for(const p of state.payments)if(!latestPayment.has(p.uid)||Number(p.createdAt)>Number(latestPayment.get(p.uid).createdAt))latestPayment.set(p.uid,p);
  return `${title('User Management','','admin')}<div class="stat-row" style="margin:16px 0"><div class="glass stat"><strong>${state.users.length}</strong><span class="small">Accounts</span></div><div class="glass stat"><strong>${active}</strong><span class="small">Full access</span></div><div class="glass stat"><strong>${state.users.length-active}</strong><span class="small">Free access</span></div></div><label class="search">${uiIcon("search")}<input aria-label="Search users" placeholder="Search name, email or user ID" data-user-search value="${esc(state.userSearch)}"></label><div class="owner-toolbar">${filters('access',[['All','All'],['Full','Full access'],['Free','Free']],filter)}<button class="icon-btn" aria-label="Refresh users" data-refresh-users>${uiIcon('↻')}</button></div>
  <div class="section-head"><h2>${users.length} account${users.length===1?'':'s'}</h2><button class="link-button" data-online-only aria-pressed="${!!state.onlineOnly}">${state.onlineOnly?'Online only ✓':'Online only'}</button></div><details class="owner-bulk"><summary>Bulk access</summary><button class="btn secondary wide" data-grant-all ${state.bulkGrantBusy?'disabled':''}>${state.bulkGrantBusy?'Granting…':get('bulkGrant.'+state.nativeUid,null)?'Resume +1 day grant':'Grant everyone +1 day Pro'}</button></details><div class="user-list">${page.rows.map(u=>{let protectedOwner=u.uid===state.nativeUid||String(u.email||'').toLowerCase()===OWNER_PREVIEW_EMAIL,online=Number(u.lastSeenAt)>Date.now()-300000,payment=latestPayment.get(u.uid);return `<div class="glass pad user-card"><div class="row between"><div class="grow"><div class="row user-name-row"><strong>${esc(u.name||u.email||'Unnamed user')}</strong><span class="presence ${online?'online':''}">${online?'Online':'Offline'}</span></div><p class="small muted">${esc(u.email||'No email')}</p></div>${protectedOwner?'<span class="tag approved">OWNER</span>':`<button class="message-user" data-message-user="${esc(u.uid)}" aria-label="Message user">${uiIcon("message")}</button>`}</div><p>${esc(protectedOwner?'Verified owner · Full access':Number(u.premiumUntil)>Date.now()?'Premium until '+new Date(u.premiumUntil).toLocaleDateString():accessLabel(u.accessUntil))}</p>${payment?`<p class="small muted">Latest GCash reference: ${esc(payment.reference)} · ${esc(payment.status)}</p>`:''}${u.accessSource&&!protectedOwner?`<p class="small muted">Source: ${esc(u.accessSource)}</p>`:''}${protectedOwner?'<div class="notice">The verified owner account is protected from access changes.</div>':`<details class="owner-access"><summary>Manage access</summary><div class="row user-actions"><button class="btn secondary" data-grant-user="${esc(u.uid)}" data-days="3">+3 days</button><button class="btn secondary" data-activate-plan="pro" data-user="${esc(u.uid)}">Activate Pro · ₱99</button><button class="btn secondary" data-activate-plan="premium" data-user="${esc(u.uid)}">Activate Premium · ₱199</button><button class="btn secondary" data-revoke-user="${esc(u.uid)}">Revoke</button><button class="btn secondary" data-printable-user="${esc(u.uid)}" ${u.printableExamUnlocked?'disabled':''}>${u.printableExamUnlocked?'Printable unlocked':'Unlock printable · payment verified'}</button></div></details>`}</div>`}).join('')||'<div class="glass empty">No users match this search.</div>'}</div>${page.footer}`}


function activationDate(value,fallback='Expiry unavailable'){
 const number=Number(value);return Number.isFinite(number)&&number>0?new Date(number).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):fallback;
}
function codeForm(){
 const d=state.codeDraft||{},kind=d.kind||'pro',date=new Date(Date.now()+7*86400000);
 const localDate=x=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;
 return `<form id="code-form" class="glass code-create-form"><div class="row between"><h2>New activation code</h2><button class="link-button" type="button" data-code-create-cancel ${state.codeBusy?'disabled':''}>Cancel</button></div><label class="field code-kind-field">Activation type<select name="kind" required>${Object.entries(ACTIVATION_KINDS).map(([value,item])=>`<option value="${value}" ${kind===value?'selected':''}>${item.label}</option>`).join('')}</select></label><p class="code-kind-description">${esc(ACTIVATION_KINDS[kind]?.description||'Choose an activation type.')}</p><div class="code-form-grid">${kind==='printable-exam'?'<div class="code-unlock-summary"><strong>Printable exam unlock</strong><small>One-time access, no expiry after redemption</small></div>':`<label class="field">Access days<input name="days" type="number" inputmode="numeric" min="1" max="365" value="${esc(d.days||30)}" required></label>`}<label class="field">Redeem before<input name="expires" type="date" value="${esc(d.expires||localDate(date))}" min="${localDate(new Date())}" required></label></div><p class="small muted code-expiry-help">The code expires at the end of the selected day. Each code can be used once.</p><button class="btn wide" ${state.codeBusy?'disabled':''}>${state.codeBusy?'Creating…':'Generate one-time code'}</button></form>`;
}
function activationCodes(){
 const found=activationRows(state.activationCodes,{query:state.codeQuery||'',status:state.codeFilter||'ready',page:state.codePage||0});
 const labels={ready:'Ready',used:'Used',revoked:'Revoked',expired:'Expired',unknown:'Check details'};
 return `${title('Activation codes','','admin')}<section class="code-manager"><div class="code-list-heading"><div><h2>Generated codes</h2><p>${found.counts.ready} ready · ${found.counts.used} used · ${found.counts.expired+found.counts.revoked} inactive</p></div><button class="btn" data-code-create ${state.codeBusy?'disabled':''}>+ New code</button></div>${state.codeCreateOpen?codeForm():''}<label class="code-search"><span class="sr-only">Search activation codes</span><input type="search" name="codeQuery" data-code-search value="${esc(state.codeQuery||'')}" placeholder="Search a code or activation type"></label><div class="code-filters" role="group" aria-label="Filter activation codes">${['ready','all','used','expired','revoked',...(found.counts.unknown?['unknown']:[])].map(status=>`<button type="button" class="pill" data-code-filter="${status}" aria-pressed="${(state.codeFilter||'ready')===status}">${status==='all'?'All':labels[status]} <span>${found.counts[status]}</span></button>`).join('')}</div><p class="code-copy-status" role="status" aria-live="polite">${esc(state.codeCopyStatus||'')}</p><div class="code-list">${found.rows.map(c=>{const kind=activationKind(c),status=activationStatus(c);return `<article class="code-row"><div class="code-row-heading"><code>${esc(c.code)}</code><span class="code-status code-status-${status}">${labels[status]}</span></div><p class="code-meta"><strong>${esc(ACTIVATION_KINDS[kind]?.label||'Unsupported type')}</strong><span>· ${kind==='printable-exam'?'One-time unlock':esc(c.days)+' days'}</span></p><div class="code-row-footer"><small>${status==='expired'?'Expired':'Redeem by'} ${esc(activationDate(c.expiresAt,c.expiresLabel||'Expiry unavailable'))}</small><div><button class="link-button" type="button" data-code-copy="${esc(c.code)}" aria-label="Copy ${esc(c.code)}">Copy</button>${status==='ready'||status==='unknown'?`<button data-revoke-code="${esc(c.id)}" class="link-button">Revoke</button>`:''}</div></div></article>`;}).join('')||`<div class="glass empty"><strong>No ${state.codeQuery?'matching':(state.codeFilter||'ready')==='all'?'generated':labels[state.codeFilter||'ready'].toLowerCase()} codes</strong><p>${state.codeQuery?'Try another code or activation type.':''}</p>${(state.codeFilter||'ready')!=='all'?'<button class="link-button" data-code-filter="all">View all codes</button>':''}</div>`}</div>${found.pages>1?`<div class="code-pagination"><button class="btn secondary" data-code-page="${found.page-1}" ${found.page===0?'disabled':''}>Previous</button><span>${found.page+1} / ${found.pages}</span><button class="btn secondary" data-code-page="${found.page+1}" ${found.page+1>=found.pages?'disabled':''}>Next</button></div>`:''}</section>`;
}



function scanner(){return `${title('Scan & extract','','more')}${state.scanOperation?`<p role="status">Processing ${state.scanProgress?.page||0} of ${state.scanProgress?.total||'…'} pages</p><button class="btn secondary" data-ocr-cancel>Cancel scan</button>`:''}${state.legacyOcrAvailable?'<button class="link-button" data-ocr-recover>Recover previous shared draft</button>':''}<div class="glass pad stack">${!window.NativeBridge||window.ESAS_WEB?'<p>Paste text below, or use the Android app to scan a document.</p><button class="btn secondary" data-go="download-app">Get the Android app</button>':`<p class="small muted">Scan a document or choose up to 20 PDF pages.</p><button class="btn wide" data-native="scan" ${state.scanOperation?'disabled':''}>Scan document</button><button class="btn secondary wide" data-native="pickSource" ${state.scanOperation?'disabled':''}>Choose PDF or image</button>`}<label class="field">Extracted text<textarea id="scan-text" style="min-height:280px" placeholder="Recognized text appears here">${esc(state.scanText||'')}</textarea></label><button class="btn wide" data-text-note>Create note from text</button>${window.NativeBridge&&!window.ESAS_WEB?'<button class="btn secondary wide" data-native="saveDraft">Save corrected draft on this device</button>':''}${ownerPreview()?'<button class="btn secondary wide" data-native="pickJsonl">Validate owner JSONL draft</button>':''}<p class="footnote">Check the extracted text before saving.</p></div>`}
function calculator(){initCalculator(state);return `<div class="calc-page-heading"><strong>Calculator</strong><button class="icon-btn" data-go="more" aria-label="Close calculator">×</button></div><div class="calc-stage">${calculatorView(state)}</div>`}
function sourceLibrary(){
 const query=state.search.trim().toLowerCase();
 const rows=spaceSources().filter(s=>[s.title,s.kind,...(s.folderPath||[])].join(' ').toLowerCase().includes(query));
 return `${title('Source library','','more')}<label class="search">${uiIcon('search')}<input data-search="sources" type="search" aria-label="Find a source" placeholder="Title or folder" value="${esc(state.search)}"></label>
 <div class="tool-head"><small>${rows.length} sources</small><button class="link-button" data-more-sources>Browse questions ›</button></div>
 ${ownerPreview()?'<button class="btn secondary wide" data-go="source-organizer">Organize source folders</button>':''}
 ${!rows.length?'<p class="empty">No matching sources.</p>':query?rows.map(s=>sourceCard(s)).join(''):sourceTreeMarkup(rows,source=>sourceCard(source))}`;
}
document.addEventListener('click',event=>{
 if(!event.target.closest('[data-more-sources]'))return;
 const term=state.search;
 state.reviewerTab='sources';state.rvPinned=false;state.rvSelected=false;state.rvScope='';state.rvFlat=!!term;
 go('reviewer');if(term){state.search=term;render();}
});
function terminology(){return `${title('Terminology','TERMS & MEANINGS','more')}${terminologyView(subjects,{subject:state.terminologySubject||'',query:state.terminologyQuery||''})}`;}
function generic(){if(state.page==='messages')return learnerMessages();if(state.page==='question-search')return questionSearchView();if(state.page==='attempt-history')return attemptHistoryView();if(state.page==='notifications')return notificationPage();if(state.page==='sources')return sourceLibrary();if(state.page==='bookmarks')return savedTools();if(state.page==='formulas')return savedFormulas();if(state.page==='help')return helpView();return aboutView()}
function appUpdate(){
  if(!window.NativeBridge||window.ESAS_WEB)return `${title('App updates','Web','more')}<div class="glass hero"><h2>Web app</h2><p class="small muted">The web version updates automatically whenever a verified release is published.</p><span class="pill">${esc(publicConfig.apkVersion)}</span></div><button class="btn secondary wide" data-go="download-app">Download Android app</button>`;
  const status=state.updateStatus||{},available=!!status.available||!!state.updateInfo,current=status.currentVersionName||state.config.currentVersionName||'2.13.0',latest=status.latestVersionName||state.updateInfo?.versionName||current,notes=status.releaseNotes||state.updateInfo?.releaseNotes||'';
  return `${title('App updates','','more')}<div class="glass hero"><div class="eyebrow">ANDROID UPDATE CENTER</div><h2>Installed · ${esc(current)}</h2><p class="small muted">${status.checking?'Checking the official release channel…':available?`Version ${esc(latest)} is ready to install.`:'You are up to date.'}</p></div>${available?`<div class="glass pad" style="margin-top:14px"><h3>What’s new in ${esc(latest)}</h3><p class="small muted">${esc(notes||'A verified ESAS Reviewer update is available.')}</p><button class="btn wide" data-action="install-update">Download verified update</button></div>`:''}<button class="btn secondary wide" style="margin-top:14px" data-action="check-update" ${status.checking?'disabled':''}>${status.checking?'Checking…':'Check again'}</button><p class="footnote">Updates are downloaded only from the official ESAS Reviewer GitHub release. Installing a correctly signed update keeps your app data.</p>`;
}
const baseGenericPage=generic;
generic=function(){return state.page==='app-update'?appUpdate():baseGenericPage()};
function promptSubscription(message='Printable Word exams require Premium or an existing printable purchase.') {state.subscriptionReason=message;state.overlay='subscription';render();}
function overlay(){if(state.overlay==='diagram'&&state.diagramQuestion){const m=questionDiagram(state.diagramQuestion);return `<div class="modal-scrim"><section class="modal diagram-viewer" role="dialog" aria-modal="true" aria-label="Question diagram"><h2>Question diagram</h2><div class="diagram-tools"><button class="btn secondary" data-diagram-zoom="out" aria-label="Zoom diagram out">−</button><output aria-live="polite">${state.diagramZoom||100}%</output><button class="btn secondary" data-diagram-zoom="in" aria-label="Zoom diagram in">+</button><button class="btn secondary" data-diagram-zoom="fit">Fit / reset</button><button class="btn secondary" data-action="close-overlay">Close</button></div><div class="diagram-pan" tabindex="0" aria-label="Diagram. Scroll or drag to pan."><img draggable="false" style="width:${state.diagramZoom||100}%;max-width:none" src="${esc(m.base64?'data:image/png;base64,'+m.base64:m.src)}" alt="${esc(state.diagramQuestion.diagramDescriptionReviewed?state.diagramQuestion.diagramDescription:m.alt)}"></div></section></div>`;}if(state.overlay==='backup'&&state.backupPreview){const p=state.backupPreview;return `<div class="modal-scrim"><div class="modal" role="dialog" aria-modal="true" aria-label="Restore backup preview"><h2>Restore backup</h2><p>${p.summary.notes} notes · ${p.summary.attempts} attempts · ${p.summary.exams} printable exams · ${p.summary.folders} folders</p><p>${p.summary.unavailable} unavailable question references · ${p.summary.expired} expired recovery attempts</p><p>Excluded: ${p.excluded.map(esc).join(', ')}. Restore requires this same account and an empty local study profile.</p><button class="btn" data-backup-restore>Restore into empty profile</button><button class="btn secondary" data-action="close-overlay">Cancel</button></div></div>`;}if(state.overlay==='subscription')return `<div class="modal-scrim"><div class="modal dialog-card" role="dialog" aria-modal="true" aria-label="Subscription required"><h2>Unlock your exam tools</h2><p>${esc(state.subscriptionReason)}</p><p class="small muted">Choose a plan to unlock all sources. Existing printable purchases remain valid.</p><div class="stack"><button class="btn wide" data-subscription-plans>View subscription plans</button><button class="btn secondary wide" data-action="close-overlay">Not now</button></div></div></div>`;if(state.overlay==='notice')return `<div class="modal-scrim"><div class="modal dialog-card" role="alertdialog" aria-modal="true"><h2>${esc(state.notice?.title||'ESAS Reviewer')}</h2><p>${esc(state.notice?.message||'')}</p><button class="btn wide" data-action="close-overlay">OK</button></div></div>`;if(state.overlay==='confirm')return `<div class="modal-scrim"><div class="modal dialog-card" role="alertdialog" aria-modal="true"><h2>${esc(state.notice?.title||'Please confirm')}</h2><p>${esc(state.notice?.message||'')}</p><div class="row"><button class="btn secondary grow" data-action="confirm-cancel">Cancel</button><button class="btn grow" data-action="confirm-ok">Confirm</button></div></div></div>`;if(state.overlay==='calculator')return `<aside class="floating-calculator ${state.calcExpandedControls?'expanded-controls':''}" role="dialog" aria-modal="false" aria-label="Calculator"><header data-calculator-drag tabindex="0" aria-label="Move calculator. Drag or use arrow keys."><strong aria-hidden="true">∑</strong><button type="button" class="icon-btn" data-calculator-options aria-label="Calculator size and tools" aria-expanded="${!!state.calcOptionsOpen}">⚙</button><button type="button" class="icon-btn" data-calculator-minimize aria-label="${state.calcMinimized?'Restore':'Minimize'} calculator">${state.calcMinimized?'+':'−'}</button><button class="icon-btn" data-action="close-overlay" aria-label="Close calculator">×</button></header>${state.calcMinimized?'':`${calculatorView(state,{overlay:true})}<footer class="calculator-resize-footer"><output data-calculator-size-value>${state.personalization.calcSize}%</output><button type="button" class="calculator-resize-corner" data-calculator-resize role="slider" aria-label="Resize calculator. Drag corner or use arrow keys." aria-valuemin="25" aria-valuemax="100" aria-valuenow="${state.personalization.calcSize}">◢</button></footer>`}</aside>`;if(state.overlay==='admin-tool'&&ownerPreview())return `<div class="modal-scrim" data-close-overlay><div class="modal" role="dialog" aria-modal="true"><div class="row between"><h2>${esc(state.adminTool)}</h2><button class="icon-btn" data-action="close-overlay">×</button></div>${state.adminTool==='GCash Support Settings'?`<div class="switch-row"><span>Show voluntary support section</span><button class="toggle ${state.supportEnabled?'on':''}" data-action="support-toggle" aria-label="Toggle support section"></button></div><p class="footnote">The approved QR image must be added before this section can accept support.</p>`:'<p class="muted">This management area is laid out for future backend integration.</p>'}</div></div>`;return ''}
// Keep unsaved fields across callbacks on this screen only. Never store credentials.
function retainAccountFields(){
 const form=document.querySelector('#profile-form, #login-form');
 if(!form||form.closest('[data-page]')?.dataset.page!==state.page)return;
 const edits=Array.from(form.elements).filter(el=>el.name&&!el.readOnly&&el.type!=='password'&&
    (el.type==='radio'?el.checked:el.defaultValue!==el.value));
 const open=document.querySelector('.portrait-editor')?.open;
 return ()=>{
   const target=document.getElementById(form.id);
   if(!target)return;
   for(const field of edits){
     if(field.type==='radio'){
       const choice=Array.from(target.elements).find(item=>item.name===field.name&&item.value===field.value);
       if(choice)choice.checked=true;
     }else if(target.elements.namedItem(field.name))target.elements.namedItem(field.name).value=field.value;
   }
   const editor=document.querySelector('.portrait-editor');
   if(open&&editor)editor.open=true;
 };
}
function render(){const restoreOwner=ownerEditedForm(),restoreFields=retainAccountFields();if(studyAuthLoad){root.innerHTML='<p class="notice" role="status">Loading saved study data…</p>';return;}if(state.page!=='active-quiz')formulaReveal=null;captureEditorDrafts();if(state.page==='quiz-setup'){state.quizSections=[...document.querySelectorAll?.('.setup-disclosure')||[]].map(d=>d.open);}applyAppearance(state.personalization);document.body.dataset.studySpace=state.studySpace;if(!state.pendingCompletion&&!state.session?.recovered&&quizExpired(state.session)&&state.page==='active-quiz'){queueMicrotask(()=>{if(quizExpired(state.session))rankingFinishQuiz();});}if(!state.nativeUid&&!['welcome','login','register','forgot','download-app'].includes(state.page))state.page='welcome';let ownerPages=['owner-inventory','owner-question','admin','submission-detail','content-manager','content-edit','user-management','payment-management','activation-codes','owner-messages','app-settings','source-organizer','tournament-settings'];if(!ownerPreview()&&ownerPages.includes(state.page))state.page='profile';document.body.dataset.theme=state.theme;document.body.dataset.darkPalette=state.darkPalette;if(window.NativeBridge)NativeBridge.setTheme(state.theme==='dark');document.querySelector('meta[name="theme-color"]').content=state.theme==='dark'?(state.darkPalette==='blue'?'#00172e':'#101318'):'#f6f8fc';let pages={terminology,'study-details':studyDetails,home,rank:rankPage,reviewer,subject:subjectDetail,lesson,quiz:quizHome,'quiz-setup':paidQuizSetup,'active-quiz':activeQuiz,results,notes,'note-edit':noteEdit,'note-folders':noteFolders,'note-folder':noteFolder,'note-pinned':()=>{state.noteFilter='Pinned';return notes()},more,welcome,'download-app':downloadApp,login:()=>accountLogin('login'),register:()=>accountLogin('register'),forgot:()=>accountLogin('forgot'),profile:accountProfile,settings,support:accessSupport,admin:ownerDashboard,'owner-inventory':ownerInventoryPage,'owner-question':ownerQuestionPage,'submission-detail':ownerSubmission,'content-manager':contentManager,'content-edit':contentEditor,'question-library':accessQuestionLibrary,'question-sources':questionSourceFolders,'printable-exam':printableExam,'user-management':userManagement,'payment-management':paymentManagement,'activation-codes':activationCodes,'owner-messages':ownerMessages,'app-settings':appSettings,'source-organizer':sourceOrganizer,'tournament-settings':tournamentSettings,tournaments:tournamentHome,'tournament-active':tournamentActive,scanner,calculator};let noNav=['welcome','login','register','forgot','active-quiz','tournament-active'];const oldNav=document.querySelector('.question-navigation');state.questionNavigation=oldNav?{key:oldNav.dataset.navQuestion,open:oldNav.open}:null;state.settingsSections={...state.settingsSections,...Object.fromEntries([...(document.querySelectorAll?.('[data-settings-section]')||[])].map(el=>[el.dataset.settingsSection,el.open]))};focusManager.beforeRender(state.page,state.overlay);root.innerHTML=`<div class="app-shell ${noNav.includes(state.page)?'':'has-nav'}" data-page="${state.page}"><main class="screen ${noNav.includes(state.page)?'no-nav':''}">${storageBanner()}${((window.ESAS_WEB&&(navigator.onLine===false||window.ESAS_OFFLINE))||(!window.ESAS_WEB&&window.NativeBridge?.isOffline?.()===true))&&!premiumAccess()?'<div class="glass pad"><h2>Offline mode requires Premium</h2><p>Connect to the internet to continue with Free or Pro.</p></div>':(pages[state.page]||generic)()}</main>${noNav.includes(state.page)?'':bottomNav()}</div>${overlay()}${appZoomControls(state.personalization)}`;if(state.page==='quiz-setup'&&state.quizSections?.length){[...document.querySelectorAll?.('.setup-disclosure')||[]].forEach((d,i)=>{d.open=state.quizSections[i]??d.open;});}if(state.updateInfo&&!state.updatePrompted){state.updatePrompted=true;setTimeout(()=>{state.notice={title:`Update ${state.updateInfo.versionName||''} available`,message:state.updateInfo.releaseNotes||'A new ESAS Reviewer version is ready.'};state.confirmAction={type:'update',url:state.updateInfo.updateUrl||''};state.overlay='confirm';render()},100)}if(!state.pendingCompletion&&state.nativeUid&&((state.page==='active-quiz'&&state.session?.timer)||state.session?.deadlineAt))startTick();else stopTick();for(const section of document.querySelectorAll?.('[data-settings-section]')||[])section.open=!!state.settingsSections?.[section.dataset.settingsSection];restoreFields?.();restoreOwner?.();
if(state.page==='source-organizer')filterSourceEditors();
if(state.page==='content-edit')previewQuestion(document.querySelector('#content-form'));
if(state.page==='tournament-settings'){const form=document.querySelector('#tournament-form');if(form)tournamentEstimate(form);}
focusManager.afterRender(state.page,state.overlay)}
function go(page){let ownerPages=['owner-inventory','owner-question','admin','submission-detail','content-manager','content-edit','user-management','payment-management','activation-codes','owner-messages','app-settings','source-organizer','tournament-settings'];if(state.page==='active-quiz'&&page!=='active-quiz')archiveActiveQuiz();if(page==='practice'){state.quizCategory='Practice Mode';state.quizSetup.practice=true;page='quiz-setup'}if(ownerPages.includes(page)&&!ownerPreview())page='profile';if(page==='calculator'){state.calcPanel='display';state.calcAdvanced=false;}state.practicePending=null;state.page=page;state.search='';state.filter='All';window.scrollTo(0,0);render();if(page==='user-management'&&window.NativeBridge)NativeBridge.loadUsers();if(page==='rank'&&window.NativeBridge)NativeBridge.loadLeaderboard()}
function startTick(){stopTick();tick=setInterval(()=>{let el=document.querySelector('[data-clock]');if(el&&state.session)el.textContent=formatElapsed(Date.now()-state.session.startedAt)},1000)}
function stopTick(){if(tick)clearInterval(tick);tick=null}
function formatElapsed(ms){let s=Math.floor(ms/1000);return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`}
function saveSession(){put('session',state.session)}
function startQuiz(){let v=state.quizSetup,{ids,choiceOrders}=createQuizSelection(availableQuestions(),v);if(!ids.length){showNotice('No questions match these filters. Choose another subject, source or type.','Quiz setup');return}state.session={ids,choiceOrders,index:0,answers:{},subjects:[...v.subjects],sources:[...(v.sources||[])],category:state.quizCategory,timer:v.timer,practice:!!v.practice,startedAt:Date.now()};saveSession();go('active-quiz')}
function finishQuiz(){let ss=state.session;if(!ss)return;let scored=scoreQuiz(questionBank,ss.ids,ss.answers);state.lastResult={ids:ss.ids,answers:ss.answers,choiceOrders:ss.choiceOrders,...scored,seconds:Math.floor((Date.now()-ss.startedAt)/1000),finishedAt:Date.now()};put('lastResult',state.lastResult);let stats=get('topicStats',{});for(const [key,value] of Object.entries(scored.topicStats)){let item=stats[key]||{attempts:0,correct:0};item.attempts+=value.attempts;item.correct+=value.correct;stats[key]=item}put('topicStats',stats);let history=get('quizHistory',[]);history.unshift({correct:scored.correct,total:scored.total,subjects:Object.keys(scored.subjectStats),finishedAt:state.lastResult.finishedAt,category:ss.category});put('quizHistory',history.slice(0,100));let percent=scored.total?Math.round(scored.correct/scored.total*100):0;if(window.NativeBridge&&state.nativeUid)NativeBridge.submitQuizResult(scored.correct,scored.total,rankForPercent(percent));state.session=null;saveSession();go('results')}
function calc(key){pressCalculatorKey(state,key);put('calcHistory',state.calcHistory);put('calcDevice',calculatorSnapshot(state));render()}
function handleAction(a){switch(a){case'theme':state.theme=state.theme==='light'?'dark':'light';put('theme',state.theme);render();break;case'guest':go('welcome');break;case'signout':if(signOutMode(state.profile,!!window.NativeBridge)==='native'){window.NativeBridge.signOut();return}state.profile={name:'Guest',role:'guest'};put('profile',state.profile);put('seen',false);go('welcome');break;case'toggle-owner':if(!ownerEligible())return;state.profile.role=state.profile.role==='owner-preview'?'learner-preview':'owner-preview';put('profile',state.profile);go(state.profile.role==='owner-preview'?'admin':'profile');break;case'mix-toggle':state.quizSetup.exactMix=!state.quizSetup.exactMix;render();break;case'practice-toggle':state.quizSetup.practice=!state.quizSetup.practice;render();break;case'timer-toggle':state.quizSetup.timer=!state.quizSetup.timer;render();break;case'random-toggle':state.quizSetup.random=!state.quizSetup.random;render();break;case'choice-shuffle-toggle':state.quizSetup.shuffleChoices=!state.quizSetup.shuffleChoices;render();break;case'start-quiz':startQuiz();break;case'exit-quiz':askConfirmation('Leave this quiz? Your progress will remain saved.',{type:'exit-quiz'});break;case'prev':if(!state.session||state.pendingCompletion)return;if(quizExpired(state.session)){rankingFinishQuiz();return;}state.practicePending=null;state.session.index=Math.max(0,state.session.index-1);saveSession();render();break;case'next':if(!state.session||state.pendingCompletion)return;if(quizExpired(state.session)){rankingFinishQuiz();return;}state.practicePending=null;state.session.index=Math.min(state.session.ids.length-1,state.session.index+1);saveSession();render();break;case'finish':requestQuizSubmission();break;case'bookmark-review':{let qs=reviewQuestions();let id=qs[state.reviewIndex]?.id;if(!id)return;state.bookmarks=state.bookmarks.includes(id)?state.bookmarks.filter(x=>x!==id):[...state.bookmarks,id];put('bookmarks',state.bookmarks);render();break}case'reveal-review':state.reviewReveal=!state.reviewReveal;render();break;case'bookmark-question':{let id=state.session.ids[state.session.index];state.bookmarks=state.bookmarks.includes(id)?state.bookmarks.filter(x=>x!==id):[...state.bookmarks,id];put('bookmarks',state.bookmarks);render();break}case'calc-overlay':state.calcAdvanced=false;state.overlay='calculator';state.calcPanel='display';render();break;case'close-overlay':state.overlay=null;state.notice=null;state.confirmAction=null;render();break;case'confirm-cancel':state.overlay=null;state.notice=null;state.confirmAction=null;render();break;case'confirm-ok':{let pending=state.confirmAction;state.overlay=null;state.notice=null;state.confirmAction=null;if(pending?.type==='revoke-user'&&window.NativeBridge)NativeBridge.revokeAccess(pending.uid);if(pending?.type==='submit-quiz'&&pending.attemptId===state.session?.attemptId){rankingFinishQuiz();return;}if(pending?.type==='leave-quiz'){rankingGo(pending.page,true);return;}if(pending?.type==='recover-study'){recoverLegacyStudy();return;}if(pending?.type==='exit-quiz')go('quiz',true);if(pending?.type==='update'&&window.NativeBridge)NativeBridge.openUpdateLink(pending.url);else render();break}case'convert':runCalculatorOperation(state,'convert');render();break;case'support-toggle':if(!ownerPreview())return;state.supportEnabled=!state.supportEnabled;put('supportEnabled',state.supportEnabled);render();break;case'new-content':if(!ownerPreview())return;state.contentEditId=null;go('content-edit');break;case'new-note':if(state.noteDraft){showNotice('Resume or discard your unfinished note before creating another.','Note draft');return;}state.editNote=null;go('note-edit');break;case'all-messages':state.messageThreadUid='';render();break;case'save-lesson':{let s=subject(state.subject),topic=state.topic||s.topics[0],key=`${s.id}::${topic}`,exists=state.lessonBookmarks.some(item=>item.key===key);state.lessonBookmarks=exists?state.lessonBookmarks.filter(item=>item.key!==key):[...state.lessonBookmarks,{key,subject:s.id,subjectName:s.name,topic}];put('lessonBookmarks',state.lessonBookmarks);render();break}case'delete-note':state.notes=state.notes.filter(n=>n.id!==state.editNote);finishNoteSave(studyStore.update({notes:state.notes,noteDraft:null}),state.editNote);break}}
document.addEventListener('click',e=>{let t=e.target.closest('[data-action],[data-go],[data-filter],[data-subject],[data-tab],[data-topic],[data-quiz-category],[data-quiz-subject],[data-answer],[data-edit-note],[data-key],[data-history],[data-admin-filter],[data-submission],[data-status],[data-admin-tool],[data-content-filter],[data-content-folder],[data-content-id],[data-close-overlay],[data-calc-tool],[data-calc-op],[data-constant],[data-calc-control],[data-calc-select-mode],[data-calc-setting],[data-calc-clear],[data-note-filter],[data-note-folder],[data-note-pin],[data-insert],[data-review-topic],[data-review-nav],[data-quiz-source],[data-source-folder],[data-message-user],[data-saved-lesson]');if(!t)return;if(t.hasAttribute('data-close-overlay')&&e.target===t){state.overlay=null;render();return}if(t.dataset.action){handleAction(t.dataset.action);return}if(t.dataset.go){if(t.dataset.go==='owner-messages')state.messageThreadUid='';go(t.dataset.go);return}if(t.dataset.filter){state.filter=t.dataset.filter;render();return}if(t.dataset.subject){state.subject=t.dataset.subject;state.lessonTab='Lessons';state.reviewTopic='All';state.reviewIndex=0;state.reviewReveal=false;go('subject');return}if(t.dataset.tab){state.lessonTab=t.dataset.tab;render();return}if(t.dataset.reviewTopic){state.reviewTopic=t.dataset.reviewTopic;state.reviewIndex=0;state.reviewReveal=false;render();return}if(t.dataset.reviewNav){let count=reviewQuestions().length;state.reviewIndex=Math.max(0,Math.min(count-1,state.reviewIndex+(t.dataset.reviewNav==='prev'?-1:1)));state.reviewReveal=false;render();return}if(t.dataset.topic){state.topic=t.dataset.topic;go('lesson');return}if(t.dataset.quizCategory){state.quizCategory=t.dataset.quizCategory;state.quizSetup.sources=state.quizCategory==='Previous Exams'?sourceRegistry.filter(s=>s.sourceType==='past-exam').map(s=>s.id):[...new Set(playableQuestions.map(q=>q.sourceId))];delete state.quizSetup.source;if(state.quizCategory==='Results & History'){go('results');return}if(state.quizCategory==='Bookmarks'){go('bookmarks');return}go('quiz-setup');return}if(t.dataset.quizSubject){let available=[...new Set(availableQuestions().map(q=>q.subject))],selected=new Set(normalizeSelectedSubjects(state.quizSetup.subjects??state.quizSetup.subject,available));if(t.dataset.quizSubject==='all')selected=available.length&&available.every(id=>selected.has(id))?new Set():new Set(available);else if(selected.has(t.dataset.quizSubject))selected.delete(t.dataset.quizSubject);else selected.add(t.dataset.quizSubject);state.quizSetup.subjects=[...selected];delete state.quizSetup.subject;render();return}if(t.dataset.quizSource){let available=sourceIdsForSubjects(availableQuestions(),state.quizSetup.subjects),selected=new Set(normalizeSelectedSources(state.quizSetup.sources??state.quizSetup.source,available));if(t.dataset.quizSource==='all')selected=available.length&&available.every(id=>selected.has(id))?new Set():new Set(available);else if(selected.has(t.dataset.quizSource))selected.delete(t.dataset.quizSource);else selected.add(t.dataset.quizSource);state.quizSetup.sources=[...selected];delete state.quizSetup.source;render();return}if(t.dataset.sourceFolder){state.sourceFolder=t.dataset.sourceFolder;render();return}if(t.dataset.messageUser){state.messageMenuId="";state.messageThreadUid=t.dataset.messageUser;go('owner-messages');return}if(t.dataset.savedLesson){let item=state.lessonBookmarks.find(x=>x.key===t.dataset.savedLesson);if(item){state.subject=item.subject;state.topic=item.topic;go('lesson')}return}if(t.dataset.answer!==undefined){let ss=state.session;if(!ss||state.pendingCompletion)return;if(quizExpired(ss)){rankingFinishQuiz();return;}let id=ss.ids[ss.index],q=attemptQuestion(ss,id),answer=Number(t.dataset.answer);if(!availableQuestions().some(q=>q.id===id)||!q||!Number.isInteger(answer)||answer<0||answer>=q.choices.length)return;if(ss.practice&&ss.answers[id]!==undefined)return;if(usesPracticeDoubleTap(ss)&&pendingPracticeAnswer(state.practicePending,ss,id)!==answer){state.practicePending={session:ss,questionId:id,answer};render();document.querySelector(`[data-answer="${answer}"]`)?.focus?.({preventScroll:true});return}state.practicePending=null;ss.answers[id]=answer;saveSession();render();return}if(t.dataset.editNote){state.editNote=t.dataset.editNote;go('note-edit');return}if(t.dataset.noteFilter){state.noteFilter=t.dataset.noteFilter;render();return}if(t.dataset.noteFolder){state.selectedFolder=t.dataset.noteFolder;go('note-folder');return}if(t.dataset.notePin){let n=state.notes.find(x=>x.id===t.dataset.notePin);if(n){n.pinned=!n.pinned;put('notes',state.notes)}render();return}if(t.dataset.insert){let area=document.querySelector('#note-form textarea');if(area){let p=area.selectionStart;area.value=area.value.slice(0,p)+t.dataset.insert+area.value.slice(p);area.focus();area.setSelectionRange(p+1,p+1)}return}if(t.dataset.key){calc(t.dataset.key);return}if(t.dataset.history){let h=state.calcHistory.find(x=>x.expression===t.dataset.history);state.calcExpression=h?.template?'':t.dataset.history;state.calcTemplate=h?.template?structuredClone(h.template):null;state.calcCursor=state.calcExpression.length;state.calcAnswer=h?.answer||'0';state.calcNumeric=Number(state.calcAnswer);state.calcAns=state.calcNumeric;state.calcPanel='display';render();return}if(t.dataset.adminFilter){if(!ownerPreview())return;state.adminFilter=t.dataset.adminFilter;render();return}if(t.dataset.submission){if(!ownerPreview())return;state.submissionId=t.dataset.submission;go('submission-detail');return}if(t.dataset.status){if(!ownerPreview()||state.page!=='submission-detail')return;let x=state.submissions.find(s=>s.id===state.submissionId);if(x&&window.NativeBridge){NativeBridge.reviewSubmission(x.id,t.dataset.status);go('admin');return}if(x){x.status=t.dataset.status;put('submissions',state.submissions)}go('admin');return}if(t.dataset.adminTool){if(!ownerPreview())return;state.adminTool=t.dataset.adminTool;state.overlay='admin-tool';render();return}if(t.dataset.contentFolder){if(!ownerPreview())return;state.ownerPage=0;state.contentFolder=t.dataset.contentFolder;render();return}if(t.dataset.contentFilter){if(!ownerPreview())return;state.ownerPage=0;state.contentFilter=t.dataset.contentFilter;render();return}if(t.dataset.contentId){if(!ownerPreview())return;state.contentEditId=t.dataset.contentId;go('content-edit');return}if(t.dataset.calcControl){calculatorControl(state,t.dataset.calcControl);put('calcDevice',calculatorSnapshot(state));render();return}if(t.dataset.calcSelectMode){let m=t.dataset.calcSelectMode;state.calcMode=m;const tool={STAT:'Statistics',MATRIX:'Matrix',VECTOR:'Vector',EQN:'Equation Solver',TABLE:'Table'}[m];if(tool){state.calcTool=tool;state.calcToolResult='';state.calcPanel='tool'}else state.calcPanel='display';render();return}if(t.dataset.calcSetting){state.calcAngle=t.dataset.calcSetting;state.calcPanel='display';render();return}if(t.dataset.calcClear){clearCalculatorData(state,t.dataset.calcClear);state.calcPanel='display';put('calcHistory',state.calcHistory);render();return}if(t.dataset.calcTool){state.calcTool=t.dataset.calcTool;state.calcToolResult='';state.calcPanel=state.calcTool==='Scientific Constants'?'constants':state.calcTool==='Metric Conversions'?'converter':state.calcTool==='History'?'history':'tool';render();return}if(t.dataset.calcOp){runCalculatorOperation(state,t.dataset.calcOp);put('calcHistory',state.calcHistory);render();return}if(t.dataset.constant){let p=state.calcCursor??state.calcExpression.length;state.calcExpression=state.calcExpression.slice(0,p)+t.dataset.constant+state.calcExpression.slice(p);state.calcCursor=p+t.dataset.constant.length;state.calcPanel='display';render();return}});
document.addEventListener('change',e=>{if(e.target.id==='quiz-count')state.quizSetup.count=Number(e.target.value);if(e.target.id==='quiz-source'){state.quizSetup.source=e.target.value;render()}if(e.target.id==='quiz-type'){state.quizSetup.type=e.target.value;render()}if(e.target.dataset.calcField){state.calcInputs[e.target.dataset.calcField]=e.target.value;if(e.target.dataset.calcField==='category'){delete state.calcInputs.from;delete state.calcInputs.to;state.calcToolResult='';render()}}});
document.addEventListener('input',e=>{if(e.target.dataset.calcField)state.calcInputs[e.target.dataset.calcField]=e.target.value;if(e.target.dataset.calcSearch!==undefined){state.calcSearch=e.target.value;let pos=e.target.selectionStart;render();let el=document.querySelector('[data-calc-search]');if(el){el.focus();el.setSelectionRange(pos,pos)}return}if(e.target.dataset.search){let pos=e.target.selectionStart;state.search=e.target.value;const results=e.target.dataset.search==='reviewer'?document.querySelector('[data-reviewer-results]'):null;if(results){const template=document.createElement('template');template.innerHTML=reviewer();const next=template.content.querySelector('[data-reviewer-results]');if(next){results.innerHTML=next.innerHTML;return;}}render();let input=document.querySelector(`[data-search="${e.target.dataset.search}"]`);if(input){input.focus();input.setSelectionRange(pos,pos)}}});
document.addEventListener('click',e=>{let t=e.target.closest('[data-calc-touch-field],[data-calc-equation-slot],[data-calc-equation],[data-calc-select-mode],[data-calc-tool]');if(!t)return;if(t.dataset.calcTouchField!==undefined){calculatorTouch(state,t.dataset.calcTouchField,t.dataset.calcTouchPos);render();return}if(t.dataset.calcEquationSlot!==undefined){let i=Number(t.dataset.calcEquationSlot);state.calcEquation.index=i;state.calcEquation.cursor=state.calcEquation.values[i].length;render();return}if(t.dataset.calcEquation){calculatorChooseEquation(state,t.dataset.calcEquation);render();return}if(t.dataset.calcSelectMode){calculatorSelectMode(state,t.dataset.calcSelectMode);render();return}if(t.dataset.calcTool==='Equation Solver'){calculatorSelectMode(state,'EQN');render()}});
document.addEventListener('submit',e=>{e.preventDefault();let form=e.target,f=new FormData(form);if(form.id==='login-form'){if(window.NativeBridge){const email=String(f.get('email')||'').trim(),password=String(f.get('password')||''),name=String(f.get('name')||'').trim();if(state.page==='forgot')window.NativeBridge.resetPassword(email);else {
  pendingPortrait=state.page==='register'?{email:email.toLowerCase(),id:f.get('portrait')}:null;
  window.NativeBridge.authenticate(state.page==='register'?'register':'login',email,password,name);
}return}showNotice('Account service is unavailable. Please try again online.','Account');return}if(form.id==='note-form'){let n={id:state.editNote||'note-'+Date.now(),title:String(f.get('title')).trim(),body:String(f.get('body')).trim(),folder:String(f.get('folder')),formula:String(f.get('formula')||'').trim(),pinned:!!f.get('pinned'),...(state.noteDraft?.values.questionId?{questionId:state.noteDraft.values.questionId,questionExcerpt:state.noteDraft.values.questionExcerpt}:{})};state.notes=state.notes.filter(x=>x.id!==n.id);state.notes.unshift(n);state.editNote=n.id;if(state.noteDraft)state.noteDraft.id=n.id;finishNoteSave(studyStore.update({notes:state.notes,noteDraft:null}),n.id);}if(form.id==='submission-form'&&window.NativeBridge){NativeBridge.submitResource(String(f.get('title')).trim(),String(f.get('category')),String(f.get('detail')).trim(),String(f.get('fileName')).trim());go('support');return}if(form.id==='submission-form'){state.submissions.unshift({id:'submission-'+Date.now(),title:String(f.get('title')).trim(),category:String(f.get('category')),detail:String(f.get('detail')).trim(),fileName:String(f.get('fileName')).trim(),submittedBy:state.profile.name,status:'Pending'});put('submissions',state.submissions);go('support')}if(form.id==='profile-form'){let details={name:String(f.get('name')||'').trim(),nickname:String(f.get('nickname')||'').trim(),age:Number(f.get('age')||0),profession:String(f.get('profession')||'').trim(),address:String(f.get('address')||'').trim(),phone:String(f.get('phone')||'').trim()};state.profileDetails={...state.profileDetails,...details};state.profile.name=details.name||state.profile.name;put('profileDetails',state.profileDetails);put('profile',state.profile);if(window.NativeBridge)NativeBridge.saveProfile(JSON.stringify(details));else showNotice('Profile saved on this device.','Profile');return}if(form.id==='source-folder-form'){let folder=String(f.get('folder')||'').trim();if(folder&&!state.customSourceFolders.includes(folder)){state.customSourceFolders.push(folder);put('customSourceFolders',state.customSourceFolders);state.sourceFolder=folder}render();return}});
document.addEventListener('input',e=>{if(e.target.dataset.contentSearch===undefined)return;let pos=e.target.selectionStart;state.ownerPage=0;state.contentSearch=e.target.value;render();let input=document.querySelector('[data-content-search]');if(input){input.focus();input.setSelectionRange(pos,pos)}});
document.addEventListener('input',e=>{if(e.target.dataset.userSearch===undefined)return;let pos=e.target.selectionStart;state.ownerPage=0;state.userSearch=e.target.value;render();let input=document.querySelector('[data-user-search]');if(input){input.focus();input.setSelectionRange(pos,pos)}});
document.addEventListener('submit',e=>{if((e.target.getAttribute?.('id')??e.target.id)!=='content-form')return;e.preventDefault();if(!ownerPreview())return;let form=e.target,f=new FormData(form),originalId=form.dataset.originalId||'',existing=state.contentItems.find(item=>item.id===originalId),subjectName=String(f.get('subjectName')||'').trim(),status=e.submitter?.value||'Draft',input={...existing,id:String(f.get('id')||'').trim(),prompt:String(f.get('prompt')||'').trim(),choices:[0,1,2,3].map(index=>String(f.get(`choice${index}`)??'')),answer:f.get('answer')===''?null:Number(f.get('answer')),explanation:String(f.get('explanation')||'').trim(),formula:String(f.get('formula')||'').trim(),subjectName,subject:existing&&existing.subjectName===subjectName?existing.subject:slug(subjectName),topic:String(f.get('topic')||'').trim(),type:String(f.get('type')||'Terminology'),sourceId:String(f.get('sourceId')||'owner-import'),sourceFile:String(f.get('sourceFile')||'').trim(),importFolder:String(f.get('importFolder')||existing?.importFolder||'Manual entries').trim(),pdfPage:Number(f.get('pdfPage')||0),number:Number(f.get('number')||1),section:String(f.get('section')||'Owner content').trim(),sourceNote:String(f.get('sourceNote')||'').trim(),status};let checked=validateManagedQuestion(input,{items:[...state.contentItems,...questionBank.filter(question=>!state.contentItems.some(item=>item.id===question.id))],originalId});if(!checked.valid){showNotice(checked.errors.join('\n'),'Content validation');return}state.contentItems=upsertManagedQuestion(state.contentItems,checked.question,originalId);if(window.NativeBridge)NativeBridge.saveContentManager(JSON.stringify(state.contentItems));state.contentEditId=null;go('content-manager')});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state.overlay){state.overlay=null;render()}});
function rankingQuizSetup(){
  const pool=availableQuestions(),setup=state.quizSetup;
  const availableSubjects=subjects.filter(item=>pool.some(question=>question.subject===item.id));
  setup.subjects=normalizeSelectedSubjects(setup.subjects??setup.subject,availableSubjects.map(item=>item.id));delete setup.subject;
  const selectedSubjectPool=pool.filter(question=>setup.subjects.includes(question.subject));
  const availableSourceIds=sourceIdsForSubjects(pool,setup.subjects);
  const availableSources=sourceRegistry.filter(source=>availableSourceIds.includes(source.id));
  setup.sources=reconcileSelectedSources(setup.sources??setup.source,availableSourceIds);delete setup.source;
  const excludeSaved=state.quizPreferences.excludeSaved;
  const {matches,remaining:unreserved}=quizSelectionPool(pool,setup,spaceQuizLibrary(),excludeSaved,questionBank);
  const remaining=unreserved.length;
  const subjectTotals=new Map();
  for(const q of pool)if((!setup.topic||q.topic===setup.topic)&&(setup.exactMix||setup.type==='All'||q.type===setup.type))subjectTotals.set(q.subject,(subjectTotals.get(q.subject)||0)+1);
  const countFor=id=>subjectTotals.get(id)||0;
  const allSourceCount=filterQuizQuestions(pool,{...setup,type:setup.exactMix?'All':setup.type,sources:availableSourceIds}).length;
  const desired=normalizeQuizCount(setup.count,Math.max(remaining,1));
  return `${title(state.quizCategory,'','quiz')}${state.quizSetup.topic?`<div class="notice">Topic: ${esc(state.quizSetup.topic)} <button class="link-button" data-clear-topic>Clear topic filter</button></div>`:''}<div class="glass pad quiz-build"><label class="field">Quiz name <small>(optional)</small><input maxlength="80" data-quiz-title placeholder="${esc(state.quizCategory)}" value="${esc(setup.quizName||'')}"></label>${!fullAccess()?'<div class="notice">Free access includes up to 40 questions per subject, refreshed every Friday.</div>':''}<details class="setup-disclosure"><summary>Subjects<small>${setup.subjects.length} selected</small></summary><fieldset class="subject-picker"><legend class="sr-only">Subjects</legend><button type="button" class="subject-option all" data-quiz-subject="all" aria-pressed="${availableSubjects.length>0&&setup.subjects.length===availableSubjects.length}">${availableSubjects.length>0&&setup.subjects.length===availableSubjects.length?'Deselect all subjects':'Select all subjects'}</button><div class="subject-option-grid">${availableSubjects.map(item=>{let active=setup.subjects.includes(item.id);return `<button type="button" class="subject-option ${active?'selected':''}" data-quiz-subject="${item.id}" aria-pressed="${active}"><span><strong>${esc(item.name)}</strong><small>${countFor(item.id)} available</small></span><span class="subject-check">${active?'✓':'＋'}</span></button>`}).join('')}</div></fieldset></details><details class="setup-disclosure"><summary>Sources<small>${setup.sources.length} selected · Browse folders</small></summary><fieldset class="subject-picker"><legend class="sr-only">Sources</legend><button type="button" class="subject-option all ${availableSources.length>0&&setup.sources.length===availableSources.length?'selected':''}" data-quiz-source="all"><span><strong>${availableSources.length>0&&setup.sources.length===availableSources.length?'Deselect all sources':'Select all sources'}</strong><small>${allSourceCount} questions in selected subjects</small></span><span class="subject-check">${availableSources.length>0&&setup.sources.length===availableSources.length?'✓':'＋'}</span></button>${sourceTreeMarkup(availableSources,source=>{const active=setup.sources.includes(source.id),count=uniqueQuizQuestions(selectedSubjectPool.filter(q=>q.sourceId===source.id&&(!setup.topic||q.topic===setup.topic)&&(setup.type==='All'||q.type===setup.type)),false).length;return `<button type="button" class="subject-option ${active?'selected':''}" data-quiz-source="${esc(source.id)}" aria-pressed="${active}"><span><strong>${esc(source.title)}</strong><small>${count} available in selected subjects</small></span><span class="subject-check">${active?'✓':'＋'}</span></button>`},true)}</fieldset></details>${savedQuizExclusionView(excludeSaved,matches.length,remaining)}${quizOptions(setup,unreserved,desired)}${!matches.length?'<div class="notice" role="status">Select subjects and sources with available questions to start.</div><button class="btn wide" data-action="start-quiz" disabled>Start quiz →</button>':remaining?`<button class="btn wide" data-action="start-quiz">Start quiz →</button>`:`<div class="notice" role="status">All matching questions are in saved quizzes. Turn off the toggle or change your filters.</div><button class="btn wide" data-action="start-quiz" disabled>Start quiz →</button>`}</div>`;
}
function rankingUpdatePage(){
  const pool=availableQuestions(),rankedSubjects=subjects.filter(item=>pool.some(question=>question.subject===item.id));
  const totals=Object.fromEntries(rankedSubjects.map(item=>[item.id,pool.filter(question=>question.subject===item.id).length]));
  const summary=rankSummary(state.rankProgress,totals),scope=state.rankView==='overall'||totals[state.rankView]?state.rankView:'overall';state.rankView=scope;
  const current=scope==='overall'?summary.overall:summary.subjects[scope];
  const localRow={uid:state.nativeUid||'local',name:state.profileDetails.name||state.profile.name||'Learner',accuracy:current.accuracy,completedUnique:current.total,bestSeconds:current.bestSeconds||Number.MAX_SAFE_INTEGER,rank:current.rank,attempts:current.attempts,subjectId:scope==='overall'?null:scope,eligible:!!current.eligible,minimumUnique:current.minimumUnique||0,local:true};
  const remote=state.leaderboard.filter(row=>scope==='overall'?(!row.subjectId||row.scope==='overall'):row.subjectId===scope).filter(row=>row.uid!==localRow.uid&&row.eligible===true),rows=[...(localRow.eligible?[localRow]:[]),...remote].sort(compareRankEntries);
  return `${title('Rank & Leaderboard','RANK MODE ONLY','home')}<div class="glass hero rank-hero"><div class="eyebrow">${scope==='overall'?'YOUR OVERALL RANK':esc(subject(scope).name.toUpperCase())}</div><div class="rank-badge">${current.rank}</div><h2>${Math.round(current.accuracy)}% accuracy · ${current.total}/${current.available} unique</h2><p class="small muted">Ordinary practice and mock quizzes never affect rank.</p></div><div class="chips"><button class="pill ${scope==='overall'?'active':''}" data-rank-view="overall">Overall</button>${rankedSubjects.map(item=>`<button class="pill ${scope===item.id?'active':''}" data-rank-view="${item.id}">${esc(item.name)}</button>`).join('')}</div><div class="notice"><strong>Fair ranking rule</strong><br>Each subject has equal weight in the overall rank. Accuracy is first, unique-question coverage is second, and best completion time is only a tie-breaker. ${current.eligible?'You are eligible for this leaderboard.':scope==='overall'?'Complete the minimum unique questions in every subject to enter the overall leaderboard.':`Complete ${current.minimumUnique} unique questions to enter this subject leaderboard.`}</div><div class="section-head"><h2>Subject progress</h2></div><div class="rank-subject-list">${rankedSubjects.map(item=>{let progress=summary.subjects[item.id],saved=state.rankSessions&&state.rankSessions[item.id];return `<div class="glass pad rank-subject-card"><div class="row between"><div class="grow"><strong>${esc(item.name)}</strong><div class="small muted">${progress.total}/${progress.available} unique · ${Math.round(progress.accuracy)}% accuracy</div></div><span class="rank-chip">${progress.rank}</span></div><div class="meter" style="margin:11px 0"><i style="width:${Math.min(100,progress.coverage)}%"></i></div><button class="btn secondary wide" data-rank-subject="${item.id}">${saved?'Continue where you stopped':'Start ranked questions'}</button></div>`}).join('')}</div><div class="section-head"><h2>${scope==='overall'?'Overall':esc(subject(scope).name)} leaderboard</h2><span class="small muted">Ranked mode</span></div>${rows.map((row,index)=>`<div class="action-row leaderboard-row"><span class="leader-position">${index+1}</span><span class="grow"><strong>${esc(row.name||'Learner')}${row.local?' (you)':''}</strong><small>${Number(row.completedUnique??row.total??0)} unique · ${Number(row.attempts||0)} session${Number(row.attempts||0)===1?'':'s'}</small></span><span class="rank-chip">${esc(row.rank||rankForPercent(Number(row.accuracy??row.bestPercent??0)))}</span><strong>${Math.round(Number(row.accuracy??row.bestPercent??0))}%</strong></div>`).join('')}<div class="notice">Public leaderboard updates remain read-only until a trusted score-verification service is available. Ranked progress is saved on this device.</div>`;
}
function rankingSessionElapsedMs(session){
  const stored=Math.max(0,Number(session.elapsedMs)||0),segment=session.segmentStartedAt?Math.max(0,Date.now()-session.segmentStartedAt):session.startedAt?Math.max(0,Date.now()-session.startedAt):0;
  return stored+segment;
}
function rankingSaveSession(){
  if(state.pendingCompletion)return false;
  if(state.session){state.session.attemptId ||= state.session.libraryId || quizId();}
  if(state.session&&state.session.mode!=='ranked'){state.session.libraryId ||= state.session.attemptId;state.quizLibrary=saveLibrarySession(state.quizLibrary,state.session);}
  if(state.session?.mode==='ranked'&&state.session.subjectId)state.rankSessions={...state.rankSessions,[state.session.subjectId]:state.session};
  const session=state.session;
  return studyStore.update({session,...(session?.mode==='ranked'?{rankSessions:state.rankSessions}:{quizLibrary:state.quizLibrary})},session?.libraryId);
}
function pauseRankedSession(){if(state.session?.mode==='ranked'){state.session.elapsedMs=rankingSessionElapsedMs(state.session);state.session.segmentStartedAt=null;state.session.startedAt=null;rankingSaveSession()}}
function startRankedSubject(subjectId){
  archiveActiveQuiz();const saved=state.rankSessions&&typeof state.rankSessions==='object'?state.rankSessions[subjectId]:null;
  if(saved&&saved.mode==='ranked'&&saved.ids?.length){state.session={...saved,attemptId:saved.attemptId||quizId(),segmentStartedAt:Date.now(),startedAt:null};rankingSaveSession();rankingGo('active-quiz');return}
  const selection=createRankedSelection(availableQuestions(),subjectId,state.rankProgress,20);
  if(!selection.ids.length){showNotice('No ranked questions are available for this subject.','Rank Mode');return}
  state.session={studySpace:state.studySpace,ids:selection.ids,choiceOrders:selection.choiceOrders,index:0,answers:{},subjects:[subjectId],sources:[],category:`${subject(subjectId).name} Rank Mode`,mode:'ranked',subjectId,timer:true,practice:false,startedAt:null,segmentStartedAt:Date.now(),elapsedMs:0};state.session=snapshotAttempt(state.session,questionBank,sourceRegistry);rankingSaveSession();rankingGo('active-quiz');
}
function rankingStartQuiz(){
  if(!state.quizSetup.subjects?.length||!state.quizSetup.sources?.length){showNotice('Select at least one subject and one source to start.','Quiz setup');return;}
  const setup=state.quizSetup;
  const {matches,remaining:pool}=quizSelectionPool(availableQuestions(),setup,spaceQuizLibrary(),state.quizPreferences.excludeSaved,questionBank);
  if(!pool.length){showNotice(matches.length?'All matching questions are in saved quizzes. Turn off the toggle or change your filters.':'No questions match these filters. Choose another subject, source or type.','Quiz setup');return;}
  setup.count=normalizeQuizCount(setup.count,pool.length);
  let selection;
  try{selection=createQuizSelection(pool,setup);}catch(error){showNotice(error.message,'Quiz setup');return;}
  archiveActiveQuiz();
  beginPractice(pool,setup,state.quizCategory,selection);
}
function beginPractice(pool,setup,category,selection=createQuizSelection(pool,setup)){
  const quizName=String(setup.quizName||'').trim().slice(0,80);
  state.session={studySpace:state.studySpace,libraryId:quizId(),elapsedMs:0,segmentStartedAt:Date.now(),ids:selection.ids,choiceOrders:selection.choiceOrders,index:0,answers:{},subjects:[...setup.subjects],sources:[...(setup.sources||[])],...(quizName?{quizName}:{}),category,mode:'practice',timer:setup.timer&&!setup.practice,practice:!!setup.practice,startedAt:null,...(setup.timer&&!setup.practice?quizDeadline(selection.ids.map(id=>questionIndex.get(id))):{})};state.session=snapshotAttempt(state.session,questionBank,sourceRegistry);rankingSaveSession();rankingGo('active-quiz');
}
function rankingFinishQuiz(){
  const session=state.session;if(!session||!state.nativeUid||state.committingQuiz||session.recovered||session.recoveryExpired)return;
  session.attemptId ||= session.libraryId || quizId();
  stopTick();
  const previous=get('lastResult',null);
  let saved;
  if(previous?.attemptId!==session.attemptId){
    const scored=scoreAttempt(session,questionBank),seconds=Math.floor((session.deadlineAt?Math.min(session.durationMs,Math.max(0,Date.now()-(session.deadlineAt-session.durationMs))):rankingSessionElapsedMs(session))/1000);
    const result={...session,...scored,answers:{...session.answers},mode:session.mode||'practice',timedOut:quizExpired(session),seconds,finishedAt:Date.now(),legacyReview:!session.questions};
    const stats=get('topicStats',{});
    for(const [key,value] of Object.entries(scored.topicStats)){const item=stats[key]||{attempts:0,correct:0};stats[key]={attempts:item.attempts+value.attempts,correct:item.correct+value.correct};}
    const history=[{attemptId:session.attemptId,correct:scored.correct,total:scored.total,subjects:Object.keys(scored.subjectStats),finishedAt:result.finishedAt,category:session.category,mode:result.mode},...get('quizHistory',[])];
    const rankSessions={...state.rankSessions};
    let rankProgress=state.rankProgress,quizLibrary=state.quizLibrary;
    if(session.mode==='ranked'){
      rankProgress=recordRankedAttempt(rankProgress,session.questions||questionBank,{subjectId:session.subjectId,ids:scored.scoredIds,answers:session.answers,seconds});
      delete rankSessions[session.subjectId];
    }else{
      quizLibrary=saveLibrarySession(quizLibrary,session,result);
    }
    saved=studyStore.update({lastResult:result,topicStats:stats,quizHistory:history.slice(0,100),rankProgress,rankSessions,quizLibrary,session:null},session.libraryId);
  }else saved=studyStore.flush();
  state.pendingCompletion=true;
  state.committingQuiz=!!saved?.then;
  if(state.committingQuiz){state.overlay=null;render();}
  afterStudySave(saved,success=>{
    state.committingQuiz=false;
    state.pendingCompletion=!success;
    if(!success){render();return;}
    loadAccountStudy();state.overlay=null;state.notice=null;state.confirmAction=null;rankingGo('results',true);
  });
}
let formulaReveal=null;
function quizSaveStatus(session){
  const status=studyStore.status();
  if(status.saving)return 'Saving on this device…';
  if(status.dirty||status.unreadable)return 'Changes are not saved.';
  if(session?.mode==='ranked')return 'Ranked answers are scored once per unique question.';
  return session?.practice?'Practice feedback is saved with your answer.':'Answers saved on this device.';
}
function rankingActiveQuiz(){
  if(state.session?.recovered){const s=state.session,readonly=s.recoveryExpired||s.originalMode==='ranked'||s.mode==='ranked'||!!s.deadlineAt&&s.deadlineAt<=Date.now();return `${title('Recovered attempt','BACKUP RECOVERY','quiz')}<p class="notice">${readonly?'This expired or ranked attempt is read-only. It cannot be submitted.':'This restored attempt is paused. Its original timer continues if it was timed.'}</p>${s.ids.map(id=>{const q=attemptQuestion(s,id),choice=s.answers[id];return `<section class="glass pad"><strong>${esc(q?.prompt||id)}</strong><p>Your saved answer: ${esc(Number.isInteger(choice)?q?.choices?.[choice]||'Unavailable choice':'Unanswered')}</p></section>`;}).join('')}${readonly?'':'<button class="btn" data-recovery-resume>Resume recovered practice</button>'}<button class="btn secondary" data-go="quiz">Saved attempts</button>`;}

  const session=state.session;if(!session)return quizHome();const question=attemptQuestion(session,session.ids[session.index]);
  if(!entitledQuestions().some(q=>q.id===session.ids[session.index]))return `${title('Session preserved','QUESTION UNAVAILABLE OR ACCESS EXPIRED','quiz')}<div class="notice">Your answers are still saved. Restore access to continue, navigate to another question, or submit with unavailable questions excluded.</div>${questionNavigator(session)}<button class="btn" data-action="finish">Submit saved answers</button>`;
  if(!question)return `${title('Quiz unavailable','SOURCE QUESTION CHANGED OR ACCESS EXPIRED','quiz')}<div class="notice">Start a new quiz using questions currently available to this account.</div>`;
  const number=session.index+1,chosen=session.answers[question.id],revealed=session.practice&&chosen!==undefined;
  const pending=pendingPracticeAnswer(state.practicePending,session,question.id);
  const formulas=formulasForQuestion(question,session),formulaKey=[session.attemptId||session.libraryId||session.startedAt,question.id].join(':');
  if(formulaReveal?.session!==session||formulaReveal?.key!==formulaKey)formulaReveal={session,key:formulaKey,open:false};
  const formulasOpen=formulaReveal.open;

  return `<div class="quiz-head"><button class="icon-btn" data-action="exit-quiz" aria-label="Exit quiz">×</button><div class="brand">${esc(session.category)}</div><span class="pill" data-clock>${session.deadlineAt?countdown(quizRemainingMs(session)):session.timer?formatElapsed(rankingSessionElapsedMs(session)):session.practice?'Practice mode':'No timer'}</span></div><div class="row between"><span class="small muted">Question ${number} of ${session.ids.length} · ${esc(question.type)}</span><button class="link-button" data-action="bookmark-question">${state.bookmarks.includes(question.id)?'★ Saved':'☆ Bookmark'}</button></div><div class="meter quiz-progress"><i style="width:${number/session.ids.length*100}%"></i></div><div class="glass question-card"><div class="row between formula-subject-row"><span class="tag question-subject">${esc(subject(question.subject).name)}</span>${formulaToggle(formulas,formulasOpen)}</div><h2>${esc(question.prompt)}</h2>${questionMediaHtml(question)}${practiceTapHint(session,pending,revealed)}${(session.choiceOrders?.[question.id]||[0,1,2,3]).map((original,index)=>{let feedback=practiceChoiceState(original,chosen??pending,question.answer,revealed);return `<button class="choice ${feedback}" data-answer="${original}" ${usesPracticeDoubleTap(session)?'data-practice-confirm':''} aria-pressed="${(chosen??pending)===original}" ${revealed?'disabled':''}><span class="choice-letter">${'ABCD'[index]}</span><span>${esc(displayedChoiceText(question,original,session.choiceOrders?.[question.id]))}</span></button>`}).join('')}${revealed?`<div role="status" aria-live="polite" aria-atomic="true" class="answer-feedback ${chosen===question.answer?'correct':'incorrect'}"><strong>${chosen===question.answer?`Correct! Answer ${displayedAnswerLetter(session.choiceOrders?.[question.id],question.answer)}.`:`Not quite. The correct answer is ${displayedAnswerLetter(session.choiceOrders?.[question.id],question.answer)}.`}</strong>${explanationView(question)}${question.formula?`<span>Formula: ${esc(question.formula)}</span>`:''}</div>`:''}</div><div class="question-tools"><button class="link-button" data-question-note="${esc(question.id)}">+ Add note</button><button class="link-button" data-question-mark aria-pressed="${!!session.reviewMarks?.includes(question.id)}">${session.reviewMarks?.includes(question.id)?'⚑ Marked for review':'⚑ Mark for review'}</button></div>${questionNavigator(session)}<div class="sticky-actions"><button class="btn secondary" data-action="prev" ${session.index===0?'disabled':''}>← Previous</button><button class="btn" data-action="${number===session.ids.length?'finish':'next'}">${number===session.ids.length?'Finish quiz':'Next →'}</button></div>${formulaPanel(formulas,formulasOpen)}<div class="row between" style="margin-top:14px"><span class="small muted" data-study-save-status>${quizSaveStatus(session)}</span><button class="pill" data-action="calc-overlay">∑ Calculator</button></div>`;
}
function rankingStartTick(){stopTick();if(state.pendingCompletion||state.session?.recovered)return;tick=setInterval(()=>{if(quizExpired(state.session)){rankingFinishQuiz();return;}let element=document.querySelector('[data-clock]');if(element&&state.session)element.textContent=state.session.deadlineAt?countdown(quizRemainingMs(state.session)):formatElapsed(rankingSessionElapsedMs(state.session));},250);tick?.unref?.();}
function rankingGo(page,confirmed=false){
  if(page!=='study-details')delete state.coachType;
  if(state.committingQuiz)return;
  if(state.page==='quiz-setup'&&page!=='quiz-setup'){
   delete state.quizSetup.mixCounts;delete state.quizSetup.exactMix;delete state.quizSetup.quizName;
  }
  flushEditorDrafts();
  if(state.page==='more'){
   state.moreScroll=window.scrollY||0;state.moreEdit=false;
  }
  if(state.page==='reviewer'){state.rvQuery=state.search;state.rvScroll=window.scrollY||0;state.rvFolders=[...state.sourceExpanded];}
  if(page==='question-search'&&state.page==='reviewer'){resetReviewFilters();state.libraryBack='reviewer';}
  const restoreBrowse=page==='reviewer'&&['subject','question-library','question-search','lesson'].includes(state.page);
  if(state.page==='question-library'&&page!=='question-library'){state.rvList=null;state.rvReturn=null;}

  if(state.page==='active-quiz'&&state.session&&page!=='active-quiz'&&!confirmed){askConfirmation('Leave this quiz? Your progress remains on this device; timed exams continue counting down.',{type:'leave-quiz',page});return;}
  if(state.page!==page&&!["welcome","login","register","forgot"].includes(state.page))state.backPages=[...(state.backPages||[]),state.page].slice(-30);

  if(state.page==='owner-messages'&&page!=='owner-messages')state.messageThreadUid='';
  if(state.page!==page){if(!['content-edit','content-manager'].includes(page)||!['content-edit','content-manager'].includes(state.page))state.ownerPage=0;state.messageMenuId='';state.sourceExpanded.clear();state.practicePending=null;}
  if(page==='quiz'){state.quizSetup.practice=false;state.quizCategory='Topic Quiz';delete state.quizSetup.topic;}
  if(state.tournamentAttempt&&page!=='tournament-active')invalidateTournament();
  if(page==='tournaments'&&publicConfig.tournamentsEnabled!==true){showNotice('Tournaments are not available yet.','Coming later');return;}
  if(['home','tournaments','tournament-settings'].includes(page))loadTournament();
  const ownerPages=['admin','submission-detail','content-manager','content-edit','user-management','payment-management','activation-codes','owner-messages','app-settings','source-organizer','tournament-settings'];
  if(state.page==='active-quiz'&&page!=='active-quiz')archiveActiveQuiz();if(page==='practice'){state.quizCategory='Practice Mode';state.quizSetup.practice=true;page='quiz-setup'}
  if(state.page==='results'&&state.lastResult?.mode==='ranked'&&(page==='quiz'||page==='quiz-setup'))page='rank';
  if(state.page==='active-quiz'&&page==='quiz'&&state.session?.mode==='ranked'){pauseRankedSession();page='rank'}
  if(ownerPages.includes(page)&&!ownerPreview())page='profile';if(page==='calculator'){state.calcPanel='display';state.calcAdvanced=false;}if(restoreBrowse&&state.rvFolders)state.sourceExpanded=new Set(state.rvFolders);state.page=page;state.search=restoreBrowse?state.rvQuery||'':'';state.filter='All';window.scrollTo(0,0);render();
  if(restoreBrowse)window.scrollTo(0,state.rvScroll||0);
  if(page==='more'&&state.moreScroll)window.scrollTo(0,state.moreScroll);
  if(page==='question-search')window.scrollTo(0,state.questionSearchScroll||0);if(page==='user-management'&&window.NativeBridge)NativeBridge.loadUsers();if(page==='rank'&&window.NativeBridge)NativeBridge.loadLeaderboard();
}
rankPage=rankingUpdatePage;paidQuizSetup=rankingQuizSetup;activeQuiz=rankingActiveQuiz;startQuiz=rankingStartQuiz;finishQuiz=rankingFinishQuiz;saveSession=rankingSaveSession;startTick=rankingStartTick;go=rankingGo;
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-rank-view],[data-rank-subject]');if(!target)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(target.dataset.rankView){state.rankView=target.dataset.rankView;render();return}if(target.dataset.rankSubject){startRankedSubject(target.dataset.rankSubject);return}
},true);
function focusQuizRenameButton(id){
  [...document.querySelectorAll('[data-rename-quiz]')].find(button=>button.dataset.renameQuiz===id)?.focus({preventScroll:true});
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-exclude-saved-exams],[data-rename-quiz],[data-cancel-quiz-rename]');if(!button)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(button.hasAttribute('data-exclude-saved-exams')){
    updateQuizPreferences({excludeSaved:!state.quizPreferences.excludeSaved});render();
    document.querySelector('[data-exclude-saved-exams]')?.focus({preventScroll:true});return;
  }
  state.renameQuizId=button.dataset.renameQuiz||null;render();
  if(state.renameQuizId){const input=document.querySelector('[data-quiz-rename-form] input');input?.focus({preventScroll:true});input?.select();}
  else focusQuizRenameButton(button.dataset.cancelQuizRename);
},true);
document.addEventListener('change',event=>{
  if(event.target.dataset?.quizLibrarySort===undefined)return;
  updateQuizPreferences({sort:event.target.value});render();
  document.querySelector('[data-quiz-library-sort]')?.focus({preventScroll:true});
});
document.addEventListener('submit',event=>{
  if(event.target.dataset?.quizRenameForm===undefined)return;
  event.preventDefault();event.stopImmediatePropagation();
  const id=event.target.dataset.quizRenameForm;
  try{
    state.quizLibrary=renameSavedQuiz(state.quizLibrary,id,new FormData(event.target).get('quizName'));
    studyStore.update({quizLibrary:state.quizLibrary},id);
    state.renameQuizId=null;render();focusQuizRenameButton(id);
  }catch(error){showNotice(error.message,'Rename saved quiz');}
},true);
document.addEventListener('input',event=>{
 const input=event.target,setup=state.quizSetup;
 if(input.id==='quiz-count'){setup.count=Number(input.value);refreshQuizTotals();}
 if(input.dataset?.mixId!==undefined){
  const row=setup.mixCounts[input.dataset.mixId]??=[0,0];
  if(row)row[Number(input.dataset.mixIndex)]=input.value===''?null:Number(input.value);
  refreshQuizTotals();
 }
 if(input.dataset?.quizTitle!==undefined)setup.quizName=input.value;
 if(input.dataset?.quizSearch!==undefined){
  state.quizBrowse={...state.quizBrowse,query:input.value,limit:10};
  state.renameQuizId=null;
  const list=document.querySelector('[data-quiz-results]');
  if(list)list.innerHTML=quizRowsView(spaceQuizLibrary(),quizLibraryOptions());
 }
});
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-quiz-even],[data-quiz-filter],[data-quiz-more],[data-pin-quiz]');
 if(!button)return;
 event.preventDefault();event.stopImmediatePropagation();
 const browse=state.quizBrowse??={};
 if(button.hasAttribute('data-quiz-even')){
  const counts=state.quizSetup.mixCounts||{};
  const total=state.quizSetup.subjects.reduce((n,id)=>n+(counts[id]?.reduce((a,b)=>a+(b||0),0)||0),0);
  if(total>0)state.quizSetup.count=total;
  delete state.quizSetup.mixCounts;
 }else if(button.dataset.quizFilter){
  browse.filter=button.dataset.quizFilter;browse.limit=10;state.renameQuizId=null;
 }else if(button.hasAttribute('data-quiz-more')){
  browse.limit=(browse.limit||10)+10;
 }else if(button.dataset.pinQuiz){
  const id=button.dataset.pinQuiz;
  if(!spaceQuizLibrary().some(entry=>entry.id===id))return;
  state.quizLibrary=state.quizLibrary.map(entry=>entry.id===id?{...entry,pinned:!entry.pinned}:entry);
  studyStore.update({quizLibrary:state.quizLibrary},id);
 }
 render();
},true);

function messageTime(value){
  const date=new Date(Number(value)||0);if(!Number.isFinite(date.getTime())||!Number(value))return '';
  const sameDay=date.toDateString()===new Date().toDateString();
  return sameDay?date.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):date.toLocaleDateString([],{month:'short',day:'numeric'});
}
function messageInitial(name){return String(name||'U').trim().charAt(0).toUpperCase()||'U'}
function messengerBubble(message){
  const own=message.senderUid===state.nativeUid,removed=message.unsent===true;
  const actions=state.nativeUid?`<button type="button" class="message-more" data-message-menu="${esc(message.id)}" aria-label="Message options">•••</button>`:'';
  const menu=state.messageMenuId===message.id?`<div class="message-menu"><button type="button" data-message-delete="${esc(message.id)}">Delete for me</button>${own&&!removed?`<button type="button" class="danger-text" data-message-unsend="${esc(message.id)}">Unsend</button>`:''}</div>`:'';
  return `<div class="chat-line ${own?'own':'other'}"><div class="chat-avatar" aria-hidden="true">${esc(messageInitial(message.senderName||message.senderEmail))}</div><div class="chat-message-wrap"><div class="chat-bubble ${removed?'removed':''}">${removed?'<em>Message removed</em>':`<p>${esc(message.body)}</p>`}<div class="chat-bubble-meta">${['Message','Reply'].includes(message.kind)?'':'<span>'+esc(message.kind||'')+'</span>'}<time>${esc(clockLabel(message.createdAt))}</time></div></div>${menu}</div>${actions}</div>`;
}
function chatDraftKey(threadUid=''){return `${state.nativeUid||'guest'}:${threadUid||state.nativeUid||'guest'}`;}
function sendChatMessage(threadUid,kind,body){const key=chatDraftKey(threadUid);if(!String(body).trim()||state.chatSending?.[key]||activeThread()!==(threadUid||state.nativeUid))return;state.chatDrafts??={};state.chatDrafts[key]={body,kind};state.chatSending??={};state.chatSending[key]=true;render();
  try{NativeBridge.sendMessage(threadUid,kind,body);}
  catch{delete state.chatSending[key];showNotice('Message not sent. Your draft is still here.','Messages');}}
function messengerComposer({threadUid='',owner=false,signed=true}={}){
  const key=chatDraftKey(threadUid),draft=state.chatDrafts?.[key]||{},busy=!!state.chatSending?.[key];
  return `<form ${owner?'class="reply-form chat-composer"':'id="message-form" class="chat-composer"'} ${owner?`data-thread="${esc(threadUid)}"`:''}>${owner?'':`<label class="chat-kind"><span class="sr-only">Message type</span><select name="kind" aria-label="Message type">${['Message','Suggestion','Payment reference','Complaint'].map(kind=>`<option ${draft.kind===kind?'selected':''}>${kind}</option>`).join('')}</select></label>`}<label class="chat-input"><span class="sr-only">Message</span><textarea name="body" required maxlength="2000" rows="2" placeholder="Write a message…">${esc(draft.body||'')}</textarea></label><button class="chat-send" aria-label="Send message" ${signed&&!busy&&draft.body?.trim()?'':'disabled'}>${busy?'…':uiIcon('arrow')}</button></form><div class="composer-status" role="status">${busy?'Sending…':(draft.body?.length||0)+'/2000'}</div>`;
}
function conversationView(threadUid,owner){
  const row=conversationRows().find(r=>r.threadUid===threadUid),user=state.users.find(u=>u.uid===threadUid);
  const name=row?.name||(owner?user?.name||'Learner':'ESAS Reviewer Support');
  const email=owner?(row?.email||user?.email||''):'';
  const messages=row?.messages||[];
  let last='';
  const history=messages.map(m=>{
    const day=m.createdAt?dayLabel(m.createdAt):'';
    const divider=day!==last?`<div class="chat-day">${esc(day)}</div>`:'';
    last=day;
    return divider+messengerBubble(m);
  }).join('');
  return `${topbar('',owner?'owner-messages':'more')}
    <section class="messenger-shell thread-view">
      <header class="chat-header"><div class="chat-avatar">${owner?esc(messageInitial(name)):uiIcon('message')}</div>
        <div class="grow"><strong>${esc(name)}</strong>${email?`<small>${esc(email)}</small>`:''}</div>${refreshButton()}</header>
      <div class="chat-history" role="log" aria-label="Conversation">${history||'<div class="chat-empty"><strong>No messages yet</strong></div>'}</div>
      ${row?.unread.length?'<button class="jump-chat" data-chat-end>New messages ↓</button>':''}
      ${messengerComposer({threadUid:owner?threadUid:'',owner,signed:!!state.nativeUid})}
    </section>`;
}
function learnerMessages(){
  if(ownerEligible())return ownerPreview()?ownerMessages():accountProfile();
  return state.nativeUid?conversationView(state.nativeUid,false):accountLogin();
}
function ownerMessages(){
  if(!ownerPreview())return accountProfile();
  if(state.messageThreadUid)return conversationView(state.messageThreadUid,true);
  const query=(state.messageSearch||'').trim().toLowerCase(),all=conversationRows(),filter=state.threadFilter||'all';
  const rows=all.filter(row=>filter==='reply'?row.latest.senderUid!==state.nativeUid&&!row.latest.unsent:filter!=='unread'||row.unread.length).map(row=>{
    const match=query&&![row.name,row.email].some(text=>text.toLowerCase().includes(query));
    const preview=match?[...row.messages].reverse().find(m=>!m.unsent&&String(m.body).toLowerCase().includes(query)):row.latest;
    if(!preview)return '';
    return `<button class="conversation-row" data-message-user="${esc(row.threadUid)}">
      <span class="conversation-avatar">${esc(messageInitial(row.name))}</span>
      <span class="conversation-copy"><span class="conversation-name"><strong>${esc(row.name)}</strong><time>${esc(messageTime(preview.createdAt))}</time></span>
      <small>${preview.unsent?'Message removed':(preview.senderUid===state.nativeUid?'You: ':'')+esc(preview.body||preview.kind)}</small>
      ${row.email?`<span>${esc(row.email)}</span>`:''}</span>
      ${row.unread.length?`<b class="chat-count" aria-label="${row.unread.length} unread">${row.unread.length}</b>`:''}</button>`;
  }).join('');
  return `${title('Messages','','admin')}
    <label class="search chat-search">${uiIcon('search')}<input type="search" data-message-search aria-label="Search conversations" placeholder="Name, email or message" value="${esc(state.messageSearch||'')}"></label>
    <div class="inbox-toolbar">${filters('threads',[['all','All'],['unread','Unread ('+all.filter(r=>r.unread.length).length+')'],['reply','To reply']],filter)}${refreshButton()}</div>
    <div class="messenger-inbox">${rows||'<div class="empty">'+(query?'No matching conversations':filter==='unread'?'No unread messages':filter==='reply'?'No replies pending':'No conversations yet')+'</div>'}</div>`;
}

const renderBeforeMessenger=render;
render=function(){
  const samePage=state.lastRenderedPage===state.page,scrollY=Number(window.scrollY)||0;
  const focusedSearch=document.activeElement?.hasAttribute?.('data-message-search')?document.activeElement:null;
  const focusedSource=document.activeElement?.dataset?.quizSource;
  const chat=document.querySelector('.chat-history'),chatTop=chat?.scrollTop||0,chatNearEnd=!chat||chat.scrollHeight-chat.scrollTop-chat.clientHeight<70;
  const composer=document.querySelector('.chat-composer textarea'),focusedChat=!!composer&&document.activeElement===composer,selection=focusedChat?[composer.selectionStart,composer.selectionEnd]:null;
  const focusedExamQuestion=document.activeElement?.dataset?.examSelect;
  const examPickerScroll=state.examPickerReset?0:(document.querySelector('.exam-question-list')?.scrollTop||0);state.examPickerReset=false;
  const examOpenDetails=[...(document.querySelectorAll?.('#exam-form details[data-exam-section][open]')||[])].map(el=>el.dataset.examSection);
  const examForm=samePage&&state.page==='printable-exam'?document.querySelector('#exam-form'):null,examValues=state.examDraftPrepared?new URLSearchParams(state.examDraft):examForm?new FormData(examForm):null;state.examDraftPrepared=false;
  if(examValues){state.examDraft=[...examValues.entries()];state.examDraftUid=state.nativeUid;}
  renderBeforeMessenger();positionFloatingCalculator(state);state.lastRenderedPage=state.page;
  const restoreExam=examValues||(state.page==='printable-exam'&&state.examDraftUid===state.nativeUid&&state.examDraft?new URLSearchParams(state.examDraft):null);
  if(restoreExam){const form=document.querySelector('#exam-form');for(const input of form?.elements||[]){if(!input.name||(input.type==='radio'&&!restoreExam.has(input.name)))continue;if(input.type==='checkbox'||input.type==='radio')input.checked=restoreExam.getAll(input.name).includes(input.value);else if(restoreExam.has(input.name))input.value=restoreExam.get(input.name);}}
  if(state.page==='quiz-setup')refreshQuizTotals();
  if(state.page==='more')filterTools();
  if(state.page==='printable-exam')refreshExamMix(document.querySelector('#exam-form'));
  if(samePage){const list=document.querySelector('.exam-question-list');if(list)list.scrollTop=examPickerScroll;}
  if(focusedSearch&&samePage){
    const input=document.querySelector('[data-message-search]');
    input?.focus({preventScroll:true});input?.setSelectionRange(focusedSearch.selectionStart,focusedSearch.selectionEnd);
  }
  if(samePage&&focusedExamQuestion)[...(document.querySelectorAll?.('[data-exam-select]')||[])].find(input=>input.dataset.examSelect===focusedExamQuestion)?.focus({preventScroll:true});
  if(samePage)for(const section of examOpenDetails){const detail=document.querySelector(`[data-exam-section="${section}"]`);if(detail)detail.open=true;}
  if(samePage){if(focusedSource)document.querySelector(`[data-quiz-source="${focusedSource}"]`)?.focus({preventScroll:true});window.scrollTo(0,scrollY);}
  const history=document.querySelector('.chat-history');if(history)requestAnimationFrame(()=>{
    if(!history.isConnected)return;
    history.scrollTop=samePage&&chat&&!chatNearEnd?chatTop:history.scrollHeight;
    readVisibleChat();
  });
  if(focusedChat&&samePage){const next=document.querySelector('.chat-composer textarea');next?.focus({preventScroll:true});if(selection)next?.setSelectionRange(...selection);}
};
render();

document.addEventListener('click',event=>{
  const target=event.target.closest('[data-message-menu],[data-message-delete],[data-message-unsend],[data-action="confirm-ok"]');if(!target)return;
  if(target.dataset.messageMenu){event.preventDefault();event.stopImmediatePropagation();state.messageMenuId=state.messageMenuId===target.dataset.messageMenu?'':target.dataset.messageMenu;render();return}
  if(target.dataset.messageDelete){event.preventDefault();event.stopImmediatePropagation();state.messageMenuId='';askConfirmation('Delete this message from your chat history? The other person will still keep their copy.',{type:'delete-message',id:target.dataset.messageDelete});return}
  if(target.dataset.messageUnsend){event.preventDefault();event.stopImmediatePropagation();state.messageMenuId='';askConfirmation('Unsend this message for everyone? It will be replaced with “Message removed.”',{type:'unsend-message',id:target.dataset.messageUnsend});return}
  const pending=state.confirmAction;if(!pending||!['delete-message','unsend-message'].includes(pending.type))return;
  event.preventDefault();event.stopImmediatePropagation();state.overlay=null;state.notice=null;state.confirmAction=null;
  if(window.NativeBridge){if(pending.type==='delete-message')NativeBridge.deleteMessageForMe(pending.id);else NativeBridge.unsendMessage(pending.id)}else render();
},true);

document.addEventListener('click',e=>{const target=e.target.closest('[data-native]');if(!target||!window.NativeBridge)return;const action=target.dataset.native;if(action==='scan'||action==='pickSource'){flushEditorDrafts();state.scanOperation=quizId();state.scanProgress=null;NativeBridge[action](state.scanOperation);render();}if(action==='pickJsonl')NativeBridge.pickJsonl(JSON.stringify(questionBank.map(question=>question.id)));if(action==='publishJsonl')NativeBridge.publishJsonlDraft();if(action==='discardJsonl')NativeBridge.discardJsonlDraft();if(action==='saveDraft'){flushEditorDrafts();NativeBridge.saveDraft(state.scanText||'');}if(action==='pickResourcePdf')NativeBridge.pickResourcePdf();if(action==='pickGcashQr')NativeBridge.pickGcashQr();if(action==='pickProfilePhoto')NativeBridge.pickProfilePhoto()});
document.addEventListener('click',e=>{let t=e.target.closest('[data-status],[data-download-submission],[data-payment],[data-grant-user],[data-revoke-user],[data-refresh-users],[data-revoke-code]');if(!t||!window.NativeBridge)return;if(t.dataset.status){e.stopImmediatePropagation();NativeBridge.reviewSubmission(state.submissionId,t.dataset.status,document.querySelector('#review-message')?.value?.trim()||'');go('admin');return}if(t.dataset.downloadSubmission)NativeBridge.downloadSubmission(t.dataset.downloadSubmission);if(t.dataset.payment){
 const payment=state.payments.find(p=>p.id===t.dataset.payment);
 if(payment)confirmOwnerChange((t.dataset.paymentStatus==='Approved'?'Confirm verified payment':'Reject payment')+' of ₱'+payment.amount+' for '+(payment.email||payment.name||payment.uid)+' (reference '+payment.reference+')?', 'payment',payment.id,t.dataset.paymentStatus);
}
if(t.dataset.grantUser)confirmOwnerChange('Grant '+t.dataset.days+' days of access to '+ownerAccountLabel(t.dataset.grantUser)+'?', 'days',t.dataset.grantUser,Number(t.dataset.days));if(t.dataset.revokeUser)askConfirmation('Revoke full access for '+ownerAccountLabel(t.dataset.revokeUser)+'? The account will keep free access.',{type:'revoke-user',uid:t.dataset.revokeUser});if(t.dataset.refreshUsers!==undefined)NativeBridge.loadUsers();if(t.dataset.revokeCode)confirmOwnerChange('Revoke '+(state.activationCodes.find(c=>c.id===t.dataset.revokeCode)?.code||'this code')+'? It will no longer be redeemable.','code',t.dataset.revokeCode)},true);
document.addEventListener('submit',e=>{let form=e.target;if(form.id==='login-form'&&state.page==='register'){let f=new FormData(form);if(String(f.get('password'))!==String(f.get('confirmPassword'))){e.preventDefault();e.stopImmediatePropagation();const confirm=form.elements.namedItem('confirmPassword');confirm.setCustomValidity('Passwords do not match.');confirm.reportValidity();confirm.setCustomValidity('');return}}if(!window.NativeBridge)return;let f=new FormData(form);if(form.id==='submission-form'){e.preventDefault();e.stopImmediatePropagation();NativeBridge.submitResource(String(f.get('title')||''),String(f.get('category')||''),String(f.get('detail')||''),state.pickedResourceName);return}if(form.id==='payment-form'){e.preventDefault();e.stopImmediatePropagation();NativeBridge.submitPayment(String(f.get('reference')||''),Number(state.config.monthlyPrice||99));return}if(form.id==='activation-form'){e.preventDefault();e.stopImmediatePropagation();NativeBridge.redeemActivationCode(String(f.get('code')||''));return}if(form.id==='message-form'){e.preventDefault();e.stopImmediatePropagation();sendChatMessage('',String(f.get('kind')),String(f.get('body')||''));return}if(form.classList.contains('reply-form')){e.preventDefault();e.stopImmediatePropagation();sendChatMessage(form.dataset.thread,'Reply',String(f.get('body')||''));return}if(form.id==='code-form'){e.preventDefault();e.stopImmediatePropagation();submitActivationCode(f);return}if(form.id==='settings-form'){e.preventDefault();e.stopImmediatePropagation();NativeBridge.saveAppConfig(JSON.stringify({monthlyPrice:Number(f.get('monthlyPrice')),gcashEnabled:!!f.get('gcashEnabled'),qrphEnabled:false,facebookPageUrl:String(f.get('facebookPageUrl')||'').trim(),showGcashName:!!f.get('showGcashName'),gcashDisplayName:String(f.get('gcashDisplayName')||''),latestVersionCode:Number(f.get('latestVersionCode')),latestVersionName:String(f.get('latestVersionName')||''),updateUrl:String(f.get('updateUrl')||''),releaseNotes:String(f.get('releaseNotes')||'')}))}},true);
document.addEventListener('click',e=>{let t=e.target.closest('[data-review-nav],[data-action="bookmark-review"]');if(!t||state.page!=='question-library')return;let qs=reviewQuestions();e.stopImmediatePropagation();if(t.dataset.reviewNav){state.reviewIndex=Math.max(0,Math.min(qs.length-1,state.reviewIndex+(t.dataset.reviewNav==='prev'?-1:1)));state.reviewReveal=false;render();window.scrollTo(0,0);return}let id=qs[state.reviewIndex]?.id;if(id){state.bookmarks=state.bookmarks.includes(id)?state.bookmarks.filter(x=>x!==id):[...state.bookmarks,id];put('bookmarks',state.bookmarks);render()}},true);
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-action="check-update"],[data-action="install-update"]');if(!target)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(target.dataset.action==='check-update'&&window.NativeBridge){state.updateStatus={...state.updateStatus,checking:true};render();NativeBridge.checkForUpdates();return}
  if(target.dataset.action==='install-update'&&window.NativeBridge){const url=state.updateInfo?.updateUrl||state.updateStatus?.updateUrl;if(url)NativeBridge.openUpdateLink(url)}
},true);
const overlayBeforeSourceDetails=overlay;
overlay=function(){
  if(state.overlay!=='source-details')return overlayBeforeSourceDetails();
  const source=sourceRegistry.find(item=>item.id===state.sourceDetailsId);if(!source)return '';
  const names=(source.subjectIds||[]).map(id=>subject(id)?.name||id).join(' · ')||'Determined by each approved import';
  const type=String(source.sourceType||source.kind||'Other').split('-').map(word=>word.charAt(0).toUpperCase()+word.slice(1)).join(' ');
  return `<div class="modal-scrim" data-close-overlay><div class="modal source-details-modal" role="dialog" aria-modal="true" aria-label="Source details"><div class="row between"><h2>Source details</h2><button class="icon-btn" data-action="close-overlay" aria-label="Close source details">×</button></div><h3>${esc(source.fullTitle||source.title)}</h3><dl class="source-detail-list"><div><dt>Subject</dt><dd>${esc(names)}</dd></div><div><dt>Source type</dt><dd>${esc(type)}</dd></div><div><dt>Source year</dt><dd>${esc(source.sourceYear||'Undated')}</dd></div><div><dt>Uploader</dt><dd>${esc(source.uploaderName||'Not recorded')}</dd></div><div><dt>Date uploaded</dt><dd>${esc(source.uploadedAt||'Not recorded')}</dd></div><div><dt>Pages</dt><dd>${esc(source.pages||'Not recorded')}</dd></div><div><dt>Status</dt><dd>${esc(source.status)}</dd></div></dl></div></div>`;
};
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-source-details]');if(!target)return;
  event.preventDefault();event.stopImmediatePropagation();state.sourceDetailsId=target.dataset.sourceDetails;state.overlay='source-details';render();
},true);
if(window.NativeBridge){NativeBridge.authState();NativeBridge.loadPublishedQuestions();NativeBridge.loadAccountData()}

// Payment status is supplied by Firestore after verified server confirmation.
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-action="start-qrph"],[data-action="refresh-payment"]');
  if(!target||!window.NativeBridge||!state.nativeUid)return;
  if(target.dataset.action==='start-qrph'){
    if(publicConfig.automaticPaymentsEnabled!==true||state.qrphBusy)return;
    state.qrphBusy=true;render();NativeBridge.startQrphPayment();
  }else NativeBridge.refreshPaymentStatus();
});

function accountExams(){
  return studyStore.persistent&&!studyStore.status().unreadable
    ? studyStore.get('restoredExamLibrary',[])
    : readExamLibrary(examStorage(),state.nativeUid);
}
function savedExams(){try{return accountExams().filter(exam=>recordSpace(exam)===state.studySpace);}catch{return [];}}
function saveExamChanges(write,finish){
  // In-memory edits remain available for retry/export if the disk write fails.
  if(state.savingExam)return;
  const result=write();
  state.savingExam=!!result?.then;
  afterStudySave(result,saved=>{
    state.savingExam=false;
    if(saved!==false)finish();
    else render();
  });
}
function storeExams(rows,finish,editId){
  if(!state.nativeUid)throw Error('Sign in to save an exam.');
  saveExamChanges(()=>studyStore.persistent
    ? studyStore.updateExamLibrary(rows,editId)
    : saveExamLibrary(examStorage(),state.nativeUid,rows),finish);
}
async function exportSavedExam(exam){
 if(!premiumAccess()&&!state.printableExamUnlocked){promptSubscription();return;}
 try{const diagrams=await loadExamDiagrams(exam.questions);const bytes=createExamDocx(exam.questions,{...exam.options,diagrams}),filename=examFilename(exam);
 if(window.NativeBridge&&!window.ESAS_WEB){let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));NativeBridge.savePrintableExam(filename,btoa(binary));}
 else{const url=URL.createObjectURL(new Blob([bytes],{type:DOCX_MIME})),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
 }catch(error){showNotice(error.message,'Exam export');}
}
function examWorkspace(){
 if(state.examWorkspace?.uid!==state.nativeUid)state.examWorkspace={uid:state.nativeUid,path:[],creatingFolder:false,manual:{selected:[],search:'',page:0,selectedOnly:false,open:false}};
 return state.examWorkspace;
}
function stashExamDraft(){const form=document.querySelector('#exam-form');if(form){state.examDraft=[...new FormData(form).entries()];state.examDraftUid=state.nativeUid;}}
function printableExam(){
 const workspace=examWorkspace(),library=savedExams(),preview=library.find(x=>x.id===state.examPreviewId);
 if(preview&&(premiumAccess()||state.printableExamUnlocked))return `${title('Print','','home')}${examPreviewView(preview,!!state.examPreviewFull)}`;
 const unlocked=premiumAccess()||state.printableExamUnlocked,pool=examQuestions(unlocked?spaceBank():availableQuestions());
 const draft=state.examDraftUid===state.nativeUid&&state.examDraft?new URLSearchParams(state.examDraft):null;
 const subjectIds=draft?.getAll('subjects')||[],selectedSources=draft?.getAll('sources')||[],ids=new Set(pool.filter(q=>subjectIds.includes(q.subject)).map(q=>q.sourceId));
 let folders=[],folderError='';try{folders=readExamFolders(examStorage(),state.nativeUid);}catch(error){folderError=`<p role="alert" class="glass pad">${esc(error.message)} Your saved documents have not been changed.</p>`;}
 return `${title('Print','','home')}${folderError}${examLibraryView(library,{all:!!library.length&&workspace.listAll,search:workspace.search,sort:workspace.sort,folders,path:workspace.path,creatingFolder:workspace.creatingFolder})}${examBuilderView({library,bank:pool,registry:sourceRegistry.filter(s=>ids.has(s.id)),subjects:spaceSubjects(),sourceMarkup:sourceTreeMarkup(sourceRegistry.filter(s=>ids.has(s.id)),s=>`<label class="switch-row"><span>${esc(s.title)}</span><input type="checkbox" name="sources" value="${esc(s.id)}" ${selectedSources.includes(s.id)?'checked':''}></label>`),draft,manual:workspace.manual,unlocked:true,parent:workspace.path})}`;
}

document.addEventListener('click',event=>{
  const target=event.target.closest('[data-review-source]');if(!target)return;
  event.preventDefault();event.stopImmediatePropagation();state.reviewSource=target.dataset.reviewSource;state.rvList=null;state.rvReturn=null;if(target.hasAttribute('data-review-whole-source')){state.subject=state.rvScope||null;state.rvReturn='reviewer';}state.reviewTopic='All';state.reviewIndex=0;state.reviewReveal=false;go('question-library');
},true);
document.addEventListener('submit',event=>{
  const form=event.target;if(!['exam-form','exam-payment-form'].includes(form.id))return;
  event.preventDefault();event.stopImmediatePropagation();const data=new FormData(form);
  if(form.id==='exam-payment-form'){
    if(!state.nativeUid||!window.NativeBridge||!state.supportEnabled)return;
    NativeBridge.submitExamPayment(String(data.get('reference')||'').trim());return;
  }

  const selectedSubjects=data.getAll('subjects'),selectedSources=data.getAll('sources');
  if(!selectedSubjects.length||!selectedSources.length){showNotice('Select at least one subject and one source.');return;}
  if(!premiumAccess()&&!state.printableExamUnlocked){const pool=examQuestions(availableQuestions(),{subjects:selectedSubjects,sources:selectedSources,type:data.has('exactMix')?'All':(data.get('type')||'All')}),used=new Set(savedExams().flatMap(e=>e.questions.map(examItemKey))),reserved=new Set(state.quizLibrary.flatMap(e=>(e.session?.ids||[]).filter(id=>e.session?.answers?.[id]!==undefined)));const remaining=pool.filter(q=>!used.has(examItemKey(q))&&!reserved.has(q.id)).length;promptSubscription(!fullAccess()&&!remaining?'You have used all questions in your free question bank for these sources. Subscribe to unlock all sources.':'Printable Word exams require Premium or an existing printable purchase. Choose a subscription to unlock all sources.');return;}
  const filters={subjects:selectedSubjects,sources:selectedSources,type:data.has('exactMix')?'All':(data.get('type')||'All')},count=Number(data.get('count')),setCount=Number(data.get('setCount'));
  if(!Number.isInteger(count)||count<1){showNotice('Enter a positive whole number of questions.');return;}
  try{
    const previous=accountExams(),parent=normalizeExamPath(data.get('folder'));
    if(!parent.length)throw Error('Enter an exam folder.');
    if(parent.length>=6)throw Error('Use at most five folder levels here to leave room for the set subfolder.');
    const pool=examQuestions(spaceBank(),filters),manual=data.get('selectionMode')==='manual';
    const typeCounts=!manual&&data.has('exactMix')?mixValues(data,selectedSubjects):null;
    const candidates=manual?selectManualExamQuestions(spaceBank(),examWorkspace().manual.selected,{count,setCount,mode:data.get('setMode')}):data.get('setMode')==='different'&&data.get('excludeSaved')?unusedExamPool(spaceBank(),pool,savedExams(),parent):pool;
    const options=Object.fromEntries(['title','institution','department','course','set','columns','paperSize'].map(k=>[k,data.get(k)]));
    if(setCount>1&&options.set==='A')options.set='';
    const subjectCounts=manual?null:Object.fromEntries(selectedSubjects.map(id=>[id,Number(data.get('subjectCount:'+id)??(selectedSubjects.length===1?count:0))]));
    const sets=createExamSets(candidates,{count,setCount,subjectCounts,typeCounts,mode:data.get('setMode'),randomize:!!data.get('random'),options,distribution:{mode:data.get('answerLayout'),counts:['A','B','C','D'].map(k=>Number(data.get('answer'+k)))}}).map(exam=>({...exam,studySpace:state.studySpace,folderPath:[...parent,`Set ${exam.options.set}`],filters,selectionMode:manual?'manual':'automatic'}));
    for(const exam of sets)normalizeExamPath(exam.folderPath);
    storeExams([...sets,...previous],()=>{examWorkspace().path=sets[0].folderPath;state.examPreviewId=sets[0].id;render();window.scrollTo(0,0);});
  }catch(error){showNotice(error.message,'Exam documents');}

},true);

function sourceTreeMarkup(sources, leaf, selectable=false){
  const organization=state.page==='source-organizer'?(state.sourceOrgDraft||state.sourceOrganization):state.sourceOrganization;
  const tree=buildSourceTree(sources,organization);
  const selectableIds=selectable?new Set(availableQuestions().filter(q=>state.page==='reviewer'||state.quizSetup.subjects.includes(q.subject)).map(q=>q.sourceId)):new Set();
  const branch=node=>node.folders.map(folder=>{const ids=folderSourceIds(folder),expanded=state.sourceExpanded.has(folder.key),selectableCount=ids.filter(id=>selectableIds.has(id)).length,selected=ids.filter(id=>selectableIds.has(id)&&state.quizSetup.sources.includes(id)).length;return `<section class="source-tree-folder"><div class="source-tree-heading"><button type="button" class="source-tree-toggle grow" data-source-expand="${esc(folder.key)}" aria-expanded="${expanded}"><span>${expanded?'⌄':'›'}</span><span class="source-folder-icon">${uiIcon('folder')}</span><strong>${esc(folder.label)}</strong><small>${ids.length} sources</small></button>${selectableCount?`<button type="button" class="folder-select ${selected===selectableCount?'selected':''}" data-source-group="${esc(folder.key)}" aria-label="Select sources in ${esc(folder.label)}" aria-pressed="${selected===selectableCount}">${selected===selectableCount?'✓':selected?'−':'＋'}</button>`:''}</div><div class="source-tree-children" ${expanded?'':'hidden'}>${branch(folder)}</div></section>`;}).join('')+node.sources.map(leaf).join('');
  return `<div class="source-tree">${branch(tree)}</div>`;
}
function sourceOrganizer(){
  if(!ownerPreview())return accountProfile();
  const organization=normalizeSourceOrganization(state.sourceOrgDraft||state.sourceOrganization,sourceRegistry);
  return `${title('Organize sources','','admin')}${ownerSearch('organizerQuery','Search sources or folders',state.organizerQuery)}<form id="source-organizer-form">
    <div class="owner-toolbar"><span data-source-count class="small muted"></span><button class="link-button" type="button" data-source-open="all">Expand all</button><button class="link-button" type="button" data-source-open="none">Collapse</button></div>
    <p class="small muted">Use / for subfolders. Saving changes the order for learners.</p>${sourceTreeMarkup(sourceRegistry,source=>{const entry=organization.find(x=>x.id===source.id);return `<div class="glass pad source-editor"><div class="row between"><strong>${esc(source.title)}</strong><div class="row"><button type="button" class="icon-btn" data-source-reorder="${esc(source.id)}" data-direction="up" aria-label="Move ${esc(source.title)} up">↑</button><button type="button" class="icon-btn" data-source-reorder="${esc(source.id)}" data-direction="down" aria-label="Move ${esc(source.title)} down">↓</button></div></div><label class="field">Folder path<input data-organizer-path="${esc(source.id)}" value="${esc(entry.path.join(' / '))}" maxlength="400"></label><input type="hidden" data-organizer-order="${esc(source.id)}" value="${entry.order}"></div>`;})}<button class="btn wide">Save source arrangement</button></form>`;
}
function collectSourceOrganization(){
  return normalizeSourceOrganization([...document.querySelectorAll('[data-organizer-path]')].map(input=>({id:input.dataset.organizerPath,path:input.value,order:Number(document.querySelector(`[data-organizer-order="${input.dataset.organizerPath}"]`)?.value)||0})),sourceRegistry);
}
function archiveActiveQuiz(){
  if(!state.session)return;
  if(state.session.mode==='ranked'){pauseRankedSession();return;}
  state.session.elapsedMs=rankingSessionElapsedMs(state.session);state.session.segmentStartedAt=null;state.session.startedAt=null;rankingSaveSession();
}
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-source-expand],[data-source-group],[data-source-reorder],[data-open-quiz],[data-delete-quiz],[data-action="retry-wrong"],[data-action="retry-exam"],[data-action="retry-shuffle"],[data-action="confirm-ok"]');if(!target)return;
  if(target.dataset.sourceExpand){event.preventDefault();event.stopImmediatePropagation();if(state.page==='source-organizer')state.sourceOrgDraft=collectSourceOrganization();const key=target.dataset.sourceExpand;if(state.sourceExpanded.has(key))state.sourceExpanded.delete(key);else state.sourceExpanded.add(key);render();return;}
  if(target.dataset.sourceGroup){event.preventDefault();event.stopImmediatePropagation();const pool=state.page==='reviewer'?availableQuestions():availableQuestions().filter(q=>state.quizSetup.subjects.includes(q.subject)),allowed=new Set(pool.map(q=>q.sourceId)),tree=buildSourceTree(sourceRegistry.filter(s=>allowed.has(s.id)),state.sourceOrganization);const find=node=>node.key===target.dataset.sourceGroup?node:node.folders.map(find).find(Boolean);const folder=find(tree);if(!folder)return;const ids=folderSourceIds(folder),selected=new Set(state.quizSetup.sources);if(ids.every(id=>selected.has(id)))ids.forEach(id=>selected.delete(id));else ids.forEach(id=>selected.add(id));state.quizSetup.sources=[...selected];render();return;}
  if(target.dataset.sourceReorder){event.preventDefault();event.stopImmediatePropagation();if(!ownerPreview())return;const entries=collectSourceOrganization(),entry=entries.find(x=>x.id===target.dataset.sourceReorder),siblings=entries.filter(x=>JSON.stringify(x.path)===JSON.stringify(entry.path)).sort((a,b)=>a.order-b.order||sourceRegistry.find(s=>s.id===a.id).title.localeCompare(sourceRegistry.find(s=>s.id===b.id).title,undefined,{numeric:true}));const index=siblings.indexOf(entry),other=index+(target.dataset.direction==='up'?-1:1);if(other>=0&&other<siblings.length)[siblings[index],siblings[other]]=[siblings[other],siblings[index]];siblings.forEach((x,i)=>x.order=i);state.sourceOrgDraft=entries;render();return;}
  if(target.dataset.openQuiz){event.preventDefault();event.stopImmediatePropagation();const entry=state.quizLibrary.find(x=>x.id===target.dataset.openQuiz);if(!entry)return;archiveActiveQuiz();if(entry.status==='Completed'){state.lastResult=entry.result;put('lastResult',state.lastResult);go('results');}else{state.session={...entry.session,attemptId:entry.session.attemptId||entry.id,answers:{...entry.session.answers},reviewMarks:[...(entry.session.reviewMarks||[])],segmentStartedAt:Date.now(),startedAt:null};saveSession();go('active-quiz');}return;}
  if(target.dataset.deleteQuiz){event.preventDefault();event.stopImmediatePropagation();askConfirmation('Delete this saved quiz and its saved result?',{type:'delete-quiz',id:target.dataset.deleteQuiz});return;}
  if(['retry-exam','retry-shuffle'].includes(target.dataset.action)){event.preventDefault();event.stopImmediatePropagation();const retry=createExamRetry(availableQuestions(),state.lastResult,target.dataset.action==='retry-shuffle');if(!retry)return;archiveActiveQuiz();state.session=snapshotAttempt(retry,questionBank,sourceRegistry);saveSession();go('active-quiz');return;}
  if(target.dataset.action==='retry-wrong'){event.preventDefault();event.stopImmediatePropagation();const retry=createWrongAnswerRetry(availableQuestions(),state.lastResult);if(!retry)return;archiveActiveQuiz();state.session=snapshotAttempt(retry,questionBank,sourceRegistry);saveSession();go('active-quiz');return;}
  if(target.dataset.action==='confirm-ok'&&state.confirmAction?.type==='delete-quiz'){event.preventDefault();event.stopImmediatePropagation();const id=state.confirmAction.id,entry=state.quizLibrary.find(x=>x.id===id);state.quizLibrary=state.quizLibrary.filter(x=>x.id!==id);put('quizLibrary',state.quizLibrary);if(state.session?.libraryId===id){state.session=null;put('session',null);}if(entry?.result&&state.lastResult?.finishedAt===entry.result.finishedAt){state.lastResult=null;put('lastResult',null);}state.overlay=null;state.notice=null;state.confirmAction=null;go('quiz');}
},true);
document.addEventListener('submit',event=>{
  if(event.target.id!=='source-organizer-form')return;event.preventDefault();event.stopImmediatePropagation();if(!ownerPreview())return;
  state.sourceOrgDraft=collectSourceOrganization();
  if(window.NativeBridge)NativeBridge.saveSourceOrganization(JSON.stringify(state.sourceOrgDraft));
  else{state.sourceOrganization=state.sourceOrgDraft;put('sourceOrganization',state.sourceOrganization);showNotice('Source arrangement saved on this device.');}
},true);

// Tournaments are separate from saved practice and ranked progress.
state.tournamentStatus=null;state.tournamentAttempt=null;state.tournamentBusy=false;state.tournamentStatusError='';
function loadTournament(){if(publicConfig.tournamentsEnabled===true&&state.nativeUid&&NativeBridge.tournamentCall)NativeBridge.tournamentCall(JSON.stringify({action:'status'}));}
function tournamentRows(rows){return rows.map((row,i)=>`<div class="action-row"><strong>${i+1}</strong><span class="grow">${esc(row.name||'Learner')}</span><strong>${row.score}/${row.total}</strong><span>${formatElapsed(row.elapsedMs)}</span></div>`).join('')||'<p class="small muted">Results appear after the contest closes.</p>';}
function tournamentHome(){const d=state.tournamentStatus;return `${title('Tournaments','COMPETE · RANK UP · WIN REWARDS','home')}${tournamentCard()}<div class="glass pad"><p>Open to every registered account, including Free. One try per tournament. Leaving, refreshing or putting the app in the background uses your attempt.</p><p>Rankings use correct answers, then completion time. All entrants receive the same number of items. Rewards are Premium access days.</p>${d?.result?`<div class="notice">Your result: ${d.result.score}/${d.result.total} · ${formatElapsed(d.result.elapsedMs)}</div>`:''}<button class="btn secondary wide" data-tournament-refresh>Refresh leaderboard</button></div><div class="section-head" id="full-leaderboard"><h2>Full leaderboard</h2></div>${tournamentRows(d?.entries||[])}`;}

function tournamentActive(){const a=state.tournamentAttempt;if(!a)return tournamentHome();const q=a.questions[a.index];return `<div class="quiz-head"><strong>Tournament</strong><span>Question ${a.index+1} / ${a.questions.length}</span></div><p class="notice">Stay on this screen. Leaving invalidates your only attempt.</p><div class="glass question-card"><span class="tag">${esc(q.type)}</span><h2>${esc(q.prompt)}</h2><button class="link-button" data-question-note="${esc(q.id)}">Create note about this question</button>${questionMediaHtml(q)}${q.choices.map((choice,i)=>`<button class="choice ${a.answers[q.id]===i?'selected':''}" data-tournament-answer="${i}" ${state.tournamentBusy?'disabled':''}><span class="choice-letter">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i]}</span><span>${esc(choice)}</span></button>`).join('')}</div><div class="sticky-actions"><button class="btn secondary" data-tournament-prev ${!a.index||state.tournamentBusy?'disabled':''}>Previous</button><button class="btn" data-tournament-next ${state.tournamentBusy?'disabled':''}>${a.index===a.questions.length-1?'Submit exam':'Next →'}</button></div>`;}
function invalidateTournament(){if(!state.tournamentAttempt&&!state.tournamentJoining)return;const tournamentId=state.tournamentAttempt?.tournamentId;state.tournamentCancelled=true;put('tournamentActive',null);state.tournamentAttempt=null;state.tournamentJoining=false;state.tournamentBusy=false;NativeBridge.tournamentCall(JSON.stringify({action:'invalidate',tournamentId}));state.page='tournaments';}
window.esasNative.tournament=function(result){const d=JSON.parse(result);if(d.error){if(d.action==='status'){state.tournamentStatusError=d.error;render();return;}state.bulkGrantBusy=false;state.tournamentBusy=false;state.tournamentJoining=false;showNotice(d.error,'Tournament');return}if(d.action==='grantAllPro'){if(d.operationId!==get('bulkGrant.'+state.nativeUid,null))return;if(!ownerEligible())return;if(d.done){put('bulkGrant.'+state.nativeUid,null);state.bulkGrantBusy=false;NativeBridge.loadUsers();showNotice(`Granted +1 day Pro to ${d.granted} accounts. Existing Premium benefits were kept.`,'Grant complete');}else{state.bulkGrantBusy=true;NativeBridge.tournamentCall(JSON.stringify({action:'grantAllPro',operationId:d.operationId}));}return;}if(d.action==='activatePlan'){NativeBridge.loadAccountData();showNotice('30-day plan activated after payment verification.','Plan activated');return}if(['create','settle','stop'].includes(d.action)){loadTournament();showNotice(d.action==='create'?'Tournament started. Every account can join once.':d.action==='stop'?'Tournament stopped. Rewards are finalizing.':'Rankings and rewards finalized.','Tournament');return}if(d.action==='status'){state.tournamentStatusError='';state.tournamentStatus=d;render();return}if(d.action==='start'){state.tournamentJoining=false;state.tournamentBusy=false;state.tournamentAttempt={...d,index:0,answers:{}};put('tournamentActive',{uid:state.nativeUid,tournamentId:d.tournamentId});if(state.tournamentCancelled||document.hidden||!['home','tournaments'].includes(state.page)){invalidateTournament();render();return}go('tournament-active');return}if(d.action==='submit'){put('tournamentActive',null);state.tournamentAttempt=null;state.tournamentBusy=false;go('tournaments');showNotice(`You scored ${d.score}/${d.total} in ${formatElapsed(d.elapsedMs)}. Rankings and rewards are finalized after the tournament closes.`,'Exam submitted');return}if(d.action==='invalidate'){state.tournamentStatus={...(state.tournamentStatus||{}),day:d.day,status:'invalid'};if(state.page==='tournament-active')state.page='tournaments';render();}};
document.addEventListener('click',event=>{const t=event.target.closest('[data-tournament-start],[data-tournament-refresh],[data-tournament-answer],[data-tournament-prev],[data-tournament-next]');if(!t)return;event.stopImmediatePropagation();event.preventDefault();if(publicConfig.tournamentsEnabled!==true)return;if(t.hasAttribute('data-tournament-refresh')){loadTournament();return}if(t.hasAttribute('data-tournament-start')){if(state.tournamentBusy)return;state.tournamentCancelled=false;state.tournamentBusy=true;state.tournamentJoining=true;render();NativeBridge.tournamentCall(JSON.stringify({action:'start'}));return}const a=state.tournamentAttempt;if(!a||state.tournamentBusy)return;if(t.hasAttribute('data-tournament-answer'))a.answers[a.questions[a.index].id]=Number(t.dataset.tournamentAnswer);else if(t.hasAttribute('data-tournament-prev'))a.index=Math.max(0,a.index-1);else if(a.index<a.questions.length-1)a.index++;else {if(Object.keys(a.answers).length!==a.questions.length){showNotice('Answer every question before submitting.','Tournament');return}state.tournamentBusy=true;NativeBridge.tournamentCall(JSON.stringify({action:'submit',tournamentId:a.tournamentId,answers:a.answers}));}render();},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden){invalidateTournament();render();}});
window.addEventListener?.('pagehide',invalidateTournament);
window.addEventListener?.('popstate',()=>{invalidateTournament();render();});
window.addEventListener?.('esas-background',()=>{if(state.tournamentAttempt||state.tournamentJoining){invalidateTournament();render();}});

window.addEventListener?.('blur',()=>{if(state.tournamentAttempt||state.tournamentJoining){invalidateTournament();render();}});

// Open the verified Facebook support link outside the Android WebView.
document.addEventListener("click",event=>{const t=event.target.closest("[data-facebook-link]");if(!t)return;if(!window.ESAS_WEB&&window.NativeBridge){event.preventDefault();NativeBridge.openUpdateLink(t.dataset.facebookLink);}},true);

document.addEventListener('click',event=>{const t=event.target.closest('[data-printable-user]');if(t&&ownerEligible()){event.preventDefault();event.stopImmediatePropagation();askConfirmation('Confirm you verified the separate ₱249 printable exam payment for this account?',{type:'grant-printable',uid:t.dataset.printableUser});return;}const pending=state.confirmAction;if(event.target.closest('[data-action="confirm-ok"]')&&pending?.type==='grant-printable'&&ownerEligible()){event.preventDefault();event.stopImmediatePropagation();state.overlay=null;state.confirmAction=null;NativeBridge.grantPrintableAccess(pending.uid);}},true);

document.addEventListener('click',event=>{const t=event.target.closest('[data-quiz-type]');if(!t)return;event.preventDefault();event.stopImmediatePropagation();if(!['All','Terminology','Solving'].includes(t.dataset.quizType))return;state.quizSetup.type=t.dataset.quizType;render();},true);

function planCards(){return [
 {name:'Free',price:0,icon:'▥',subtitle:'Good for casual practice',features:['40 items per subject','Refresh every Friday','Available every 7 days'],action:'Continue Free',key:'free'},
 {name:'Pro',price:99,icon:'♛',subtitle:'Best value for most users',features:['All items available','Full reviewer access','All quiz content unlocked'],action:'Choose Pro →',key:'pro',badge:'☆ Popular'},
 {name:'Premium',price:199,icon:'◇',subtitle:'Complete and unlimited access',features:['All items available','Offline mode','Printable exams'],action:'Choose Premium →',key:'premium',badge:'♛ Best Choice'}
 ].map(p=>`<div class="glass plan-card ${p.key}">${p.badge?`<span class="plan-badge">${p.badge}</span>`:''}<div class="plan-head">${glyph(p.icon,p.key==='premium'?'amber':p.key==='pro'?'violet':'blue')}<div class="grow"><h2>${p.name} Plan</h2><p class="muted">${p.subtitle}</p></div><div class="plan-price"><strong>₱${p.price}</strong><small>${p.price?'30 days access':'Always free'}</small></div></div><div class="plan-body"><ul>${p.features.map(f=>`<li><span>✓</span>${f}</li>`).join('')}</ul><button class="btn ${p.key==='free'?'secondary':''}" data-plan="${p.key}">${p.action}</button></div></div>`).join('')+`<div class="notice">ⓘ Message the owner for activation after payment verification. Never send your password.</div><div class="section-head"><h2>Payment methods</h2></div><p class="muted">Use the owner’s verified payment details.</p><div class="grid2"><div class="glass pad">GCash</div><div class="glass pad">Maya · ask owner for details</div></div>`;}
function tournamentCard(){const d=state.tournamentStatus,t=d?.tournament,live=t?.status==='live'&&t.endsAt>Date.now(),entries=d?.entries||[],enabled=publicConfig.tournamentsEnabled===true;
 return `<section class="glass tournament-card">${state.tournamentStatusError?`<p class="notice" role="status">Tournament connection unavailable. Check your connection and refresh the leaderboard.</p>`:''}<div class="row between"><div class="row">${glyph('🏆','amber')}<div><h2>${esc(t?.title||'Weekly Tournament')}</h2><p class="muted">Compete · Rank up · Win rewards</p></div></div><span class="live-pill ${live?'is-live':''}">${live?'● Live':'Upcoming'}</span></div><div class="grid2 tournament-stats"><div class="glass pad"><small>Questions</small><strong>${t?.count||'—'}</strong></div><div class="glass pad"><small>Top reward</small><strong>${t?.rewards?.[0]||'—'} days</strong><span>Premium access</span></div></div><div class="section-head"><h3>Top competitors</h3><span class="muted">Top ${t?.winnerCount||3}</span></div>${entries.slice(0,3).map((r,i)=>`<div class="glass competitor"><span class="medal">${i+1}</span><div class="grow"><strong>${esc(r.name)}</strong><small>${r.score}/${r.total} correct · ${formatElapsed(r.elapsedMs)}</small></div><div class="reward">${t?.rewards?.[i]?`+${t.rewards[i]} days`:''}<small>Premium</small></div></div>`).join('')||'<p class="muted">The owner will announce the next tournament.</p>'}<p class="small muted">ⓘ Ranking considers accuracy, coverage, then completion time.</p>${t?`<p class="small muted">Closes ${esc(new Date(t.endsAt).toLocaleString())}</p>`:''}<button class="btn wide" ${enabled&&live&&d?.status==='available'?'data-tournament-start':'data-go="tournaments"'} ${!enabled?'disabled':''}>${!enabled?'Awaiting tournament service':d?.status==='available'&&live?'⚔ Enter Tournament →':live?'View tournament →':'View results →'}</button><button class="link-button wide" data-go="tournaments">View full leaderboard →</button></section>`;
}
function tournamentSettings(){return `${title('Tournaments','','admin')}${state.tournamentStatus?.tournament?.status==='live'?`<section class="glass pad"><h2>${esc(state.tournamentStatus.tournament.title)}</h2><p>Stop early and finalize rewards for completed entries. Unfinished attempts cannot be submitted afterward.</p><button type="button" class="btn secondary danger-text" data-tournament-stop="${esc(state.tournamentStatus.tournament.id)}">Stop tournament</button></section>`:''}<form id="tournament-form" class="glass pad"><h2>New tournament</h2><label class="field">Title<input name="title" value="Weekly Tournament" maxlength="100" required></label><label class="field">Duration (minutes)<input name="durationMinutes" type="number" min="1" max="43200" value="10080" required></label><div class="owner-presets">${[[60,'1 hour'],[1440,'1 day'],[4320,'3 days'],[10080,'1 week']].map(([n,label])=>`<button type="button" data-duration-choice="${n}">${label}</button>`).join('')}</div><div class="owner-pair"><label class="field">Number of items<input name="count" type="number" min="1" max="500" value="80" required></label><label class="field">Number of winners<input name="winnerCount" type="number" min="1" max="20" value="3" required></label></div><label class="field">Premium reward days, first place onward<input name="rewards" value="3,2,1" required><small>Enter one reward per winner, separated by commas.</small></label><fieldset class="subject-picker"><legend>Subjects</legend><div class="owner-presets"><button type="button" data-subject-check="all">Select all</button><button type="button" data-subject-check="none">Clear</button></div>${spaceSubjects().filter(s=>playableQuestions.some(q=>inSpace(q)&&q.subject===s.id)).map(s=>`<label class="switch-row"><span>${esc(s.name)}</span><input name="subjects" type="checkbox" value="${esc(s.id)}" checked></label>`).join('')}</fieldset><p role="status" class="notice" data-event-summary></p><p class="small muted">One entry per account. Rewards finalize at closing.</p><button class="btn wide" ${publicConfig.tournamentsEnabled===true?'':'disabled'}>Start tournament</button><button type="button" class="btn secondary wide" data-tournament-settle>Finalize closed tournament</button></form>`;}
document.addEventListener('submit',event=>{if(event.target.id!=='tournament-form')return;event.preventDefault();if(!ownerPreview()||publicConfig.tournamentsEnabled!==true||!tournamentEstimate(event.target))return;const f=new FormData(event.target);NativeBridge.tournamentCall(JSON.stringify({action:'create',title:f.get('title'),durationMinutes:Number(f.get('durationMinutes')),count:Number(f.get('count')),winnerCount:Number(f.get('winnerCount')),rewards:String(f.get('rewards')).split(',').map(x=>Number(x.trim())),subjects:f.getAll('subjects')}));},true);
document.addEventListener('click',event=>{const t=event.target.closest('[data-plan],[data-tournament-settle]');if(!t)return;event.preventDefault();if(t.hasAttribute('data-tournament-settle')){if(ownerEligible())NativeBridge.tournamentCall(JSON.stringify({action:'settle'}));return;}if(t.dataset.plan==='free'){go('home');return;}state.selectedPlan=t.dataset.plan;showNotice(`${t.dataset.plan==='premium'?'Premium · ₱199':'Pro · ₱99'} for 30 days. Message the owner with your registered email and plan after payment verification. Never send your password.`,'Activate your plan');},true);

document.addEventListener('click',event=>{const t=event.target.closest('[data-activate-plan]');if(!t||!ownerEligible())return;event.preventDefault();confirmOwnerChange('Activate 30 days of '+t.dataset.activatePlan+' for '+ownerAccountLabel(t.dataset.user)+' after verifying payment?', 'plan',t.dataset.user,t.dataset.activatePlan);},true);

let offlineFlight=null;
async function configureOffline(){
 if(!window.ESAS_WEB||!('serviceWorker' in navigator))return;
 // Authentication arrives before the account document; unknown is not expired.
 if(state.nativeUid&&!state.entitlementReady){state.offlineState='checking';return;}
 if(offlineFlight){state.offlineRecheck=true;return offlineFlight;}
 const uid=state.nativeUid,eligible=premiumAccess();
 state.offlineState=eligible?'preparing':'unavailable';
 offlineFlight=(async()=>{
  try{
   if(eligible){
    const registration=await navigator.serviceWorker.register('./offline-worker.js');
    if(state.nativeUid!==uid||!premiumAccess())return;
    const check=()=>{
     if(state.nativeUid!==uid||!premiumAccess())return;
     state.offlineUpdate=!!registration.waiting;
     if(registration.active)registration.active.postMessage({type:'offline-status'});
     render();
    };
    check();
    registration.addEventListener('updatefound',()=>{
     const worker=registration.installing;
     worker?.addEventListener('statechange',()=>{if(worker.state==='redundant'){state.offlineState='failed';render();}else check();});
    });
    navigator.serviceWorker.ready.then(check).catch(()=>{state.offlineState='failed';render();});
   }else{
    for(const registration of await navigator.serviceWorker.getRegistrations())if(registration.active?.scriptURL.endsWith('/offline-worker.js'))await registration.unregister();
    for(const key of await caches.keys())if(key.startsWith('esas-premium-'))await caches.delete(key);
   }
  }catch{if(state.nativeUid===uid){state.offlineState='failed';render();}}
 })().finally(()=>{offlineFlight=null;if(state.offlineRecheck){state.offlineRecheck=false;configureOffline();}});
 return offlineFlight;
}
function offlinePanel(){
 if(!window.ESAS_WEB)return '<section class="offline-status-strip"><h3>Offline study</h3><p class="small muted">Study screens and diagrams are bundled in the Android app. Offline access follows your current plan.</p></section>';
 const labels={checking:'Checking offline eligibility…',preparing:'Preparing offline study…',ready:'Ready for offline study',failed:'Offline setup failed. Connect and retry.',unavailable:'Offline study requires Premium.'};
 return `<section class="offline-status-strip"><h3>Offline study</h3><p role="status">${labels[state.offlineState]||'Offline setup has not completed.'}</p>${state.offlineUpdate?'<p class="notice">An update is ready. Close all app tabs and reopen to apply it after saving your work.</p>':''}${premiumAccess()?'<button class="btn secondary" data-offline-retry>Check / retry offline setup</button>':''}</section>`;
}
navigator.serviceWorker?.addEventListener('message',event=>{
 if(event.data?.type==='offline-status'&&premiumAccess()){state.offlineState=event.data.ready?'ready':'failed';render();}
 if(event.data?.offline){window.ESAS_OFFLINE=true;render();}
});
document.addEventListener('click',event=>{if(event.target.closest('[data-offline-retry]')){configureOffline();render();}});
window.addEventListener?.('online',()=>{window.ESAS_OFFLINE=false;render();});
window.addEventListener?.('offline',()=>render());

document.addEventListener('click',event=>{const t=event.target.closest('[data-calc-expand],[data-calc-angle-next],[data-calc-return]');if(!t)return;event.preventDefault();if(t.hasAttribute('data-calc-return')){state.calcPanel='display';render();return;}if(t.hasAttribute('data-calc-expand'))state.calcAdvanced=!state.calcAdvanced;else state.calcAngle=['RAD','DEG','GRAD'][(['RAD','DEG','GRAD'].indexOf(state.calcAngle)+1)%3];render();});
document.addEventListener('change',event=>{if(event.target.dataset.calcField==='ohmSolve'){state.calcInputs.ohmSolve=event.target.value;state.calcToolResult='';render();}});

document.addEventListener('click',event=>{
 const t=event.target.closest('[data-exam-open],[data-exam-close],[data-exam-export],[data-exam-shuffle],[data-exam-unused],[data-exam-reselect],[data-exam-remove],[data-exam-view]');if(!t)return;event.preventDefault();event.stopImmediatePropagation();
 if(t.hasAttribute('data-exam-view')){state.examPreviewFull=!state.examPreviewFull;render();return;}if(t.hasAttribute('data-exam-close')){state.examPreviewId=null;render();return;}
 if(!premiumAccess()&&!state.printableExamUnlocked){promptSubscription();return;}
 const id=t.dataset.examOpen||t.dataset.examExport||t.dataset.examShuffle||t.dataset.examUnused||t.dataset.examReselect||t.dataset.examRemove,exam=savedExams().find(x=>x.id===id);if(!exam)return;
 if(t.dataset.examOpen){state.examPreviewId=id;render();window.scrollTo(0,0);return;}
 if(t.dataset.examExport){exportSavedExam(exam);return;}
 if(t.dataset.examRemove){askConfirmation('Remove this saved exam from this device? Downloaded Word files are kept.',{type:'remove-exam',id});return;}
 if(t.dataset.examReselect){
  const workspace=examWorkspace(),parent=examParentPath(exam),filters=exam.filters||{subjects:[...new Set(exam.questions.map(q=>q.subject))],sources:[...new Set(exam.questions.map(q=>q.sourceId))],type:'All'};
  workspace.path=parent;workspace.manual={selected:[],search:'',page:0,selectedOnly:false,open:true};
  const values=new URLSearchParams({...exam.options,set:nextExamSet(savedExams(),parent),folder:parent.join(' / '),count:exam.questions.length,setCount:1,setMode:'different',selectionMode:'manual',answerLayout:exam.distribution?.mode||'original'});
  for(const id of filters.subjects||[])values.append('subjects',id);for(const id of filters.sources||[])values.append('sources',id);values.set('type',filters.type||'All');
  document.querySelector('#exam-form')?.remove();state.examDraft=[...values.entries()];state.examDraftUid=state.nativeUid;state.examPreviewId=null;render();document.querySelector('#exam-builder')?.scrollIntoView({behavior:'smooth',block:'start'});return;
 }
 try{const created=createSiblingExam(spaceBank(),savedExams(),exam,t.dataset.examUnused?'unused':'shuffle');storeExams([{...created,studySpace:state.studySpace},...accountExams()],()=>{examWorkspace().path=created.folderPath;state.examPreviewId=created.id;render();});}catch(error){showNotice(error.message,'Exam documents');}
},true);
document.addEventListener('click',event=>{if(!event.target.closest('[data-action="confirm-ok"]')||state.confirmAction?.type!=='remove-exam')return;event.preventDefault();event.stopImmediatePropagation();try{storeExams(readExamLibrary(examStorage(),state.nativeUid).filter(x=>x.id!==state.confirmAction.id),()=>{state.confirmAction=null;state.overlay=null;state.examPreviewId=null;render();});}catch(error){showNotice(error.message,'Exam documents');}},true);

window.esasNative.messageSent=function(result){const x=JSON.parse(result);if(x.uid&&x.uid!==state.nativeUid)return;const key=chatDraftKey(x.threadUid);if(state.chatDrafts?.[key]?.body?.trim()===x.body?.trim())delete state.chatDrafts[key];if(state.chatSending)delete state.chatSending[key];if(activeThread()===x.threadUid)render();};
const operationBeforeChat=window.esasNative.operation;
window.esasNative.operation=function(result){if(JSON.parse(result).error)state.chatSending={};operationBeforeChat(result);};
document.addEventListener('input',event=>{const form=event.target.closest('.chat-composer');if(form){state.chatDrafts??={};const data=new FormData(form);state.chatDrafts[chatDraftKey(form.dataset.thread)]={body:String(data.get('body')||''),kind:String(data.get('kind')||'Reply')};
 const busy=state.chatSending?.[chatDraftKey(form.dataset.thread)];
 form.querySelector('.chat-send').disabled=!!busy||!String(data.get('body')).trim();
 if(!busy)form.nextElementSibling.textContent=String(data.get('body')).length+'/2000';
}if(event.target.hasAttribute('data-message-search')){state.messageSearch=event.target.value;const pos=event.target.selectionStart;render();const input=document.querySelector('[data-message-search]');input?.focus();input?.setSelectionRange(pos,pos);}});
document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key==='Enter'&&event.target.closest('.chat-composer')){event.preventDefault();event.target.closest('form').requestSubmit();}});

// Confirm destructive local actions and owner-only early closure before dispatch.
document.addEventListener('click',event=>{
 const clear=event.target.closest('[data-exam-clear]'),stop=event.target.closest('[data-tournament-stop]'),pending=state.confirmAction;
 if(clear){event.preventDefault();event.stopImmediatePropagation();askConfirmation('Clear saved exam documents in this study space? Downloaded Word files are kept. This cannot be undone.',{type:'clear-exams',uid:state.nativeUid,space:state.studySpace});return;}
 if(stop&&ownerEligible()){event.preventDefault();event.stopImmediatePropagation();askConfirmation('Stop this tournament now? Completed entries receive rewards. Unfinished attempts cannot be submitted afterward.',{type:'stop-tournament',id:stop.dataset.tournamentStop});return;}
 if(!event.target.closest('[data-action="confirm-ok"]')||!['clear-exams','stop-tournament'].includes(pending?.type))return;
 event.preventDefault();event.stopImmediatePropagation();state.confirmAction=null;state.overlay=null;state.notice=null;
 try{if(pending.type==='clear-exams'&&pending.uid===state.nativeUid){storeExams(accountExams().filter(exam=>recordSpace(exam)!==pending.space),()=>{state.examPreviewId=null;render();});}else if(pending.type==='stop-tournament'&&ownerEligible())NativeBridge.tournamentCall(JSON.stringify({action:'stop',tournamentId:pending.id}));render();}catch(error){showNotice(error.message,'Saved exams');}
},true);

function saveAppearance(){state.personalization=appearance(state.personalization);put('appearance',state.personalization);applyAppearance(state.personalization);positionFloatingCalculator(state);}
document.addEventListener('click',event=>{
 const t=event.target.closest('[data-grant-all],[data-online-only],button[data-surface],button[data-font],[data-appearance-reset],[data-action="confirm-ok"]');if(!t)return;
 if(t.hasAttribute('data-online-only')){state.ownerPage=0;state.onlineOnly=!state.onlineOnly;render();return;}
 if(t.hasAttribute('data-grant-all')&&ownerEligible()&&!state.bulkGrantBusy){askConfirmation('Grant every registered learner +1 day of Pro access? Existing access is extended; Premium benefits are kept. This includes offline users.',{type:'grant-all',uid:state.nativeUid});return;}
 if(t.dataset.action==='confirm-ok'&&state.confirmAction?.type==='grant-all'){event.preventDefault();event.stopImmediatePropagation();const uid=state.confirmAction.uid;state.confirmAction=null;state.overlay=null;state.notice=null;if(!ownerEligible()||uid!==state.nativeUid)return;const operationId=get('bulkGrant.'+uid,null)||quizId();put('bulkGrant.'+uid,operationId);if(get('bulkGrant.'+uid,null)!==operationId){showNotice('Unable to save the grant progress on this device. Free some storage before starting.','Grant not started');return;}state.bulkGrantBusy=true;render();NativeBridge.tournamentCall(JSON.stringify({action:'grantAllPro',operationId}));return;}
 if(t.dataset.surface)state.personalization.style=t.dataset.surface;else if(t.dataset.font)state.personalization.font=t.dataset.font;else if(t.hasAttribute('data-appearance-reset'))state.personalization=appearance();else return;saveAppearance();render();
},true);
document.addEventListener('input',event=>{if(event.target.hasAttribute('data-appearance-color')){state.personalization.accent=event.target.value;saveAppearance();}if(event.target.hasAttribute('data-calculator-size')){state.personalization.calcSize=Number(event.target.value);saveAppearance();document.querySelectorAll('[data-calculator-size-value]').forEach(el=>el.textContent=state.personalization.calcSize+'%');positionFloatingCalculator(state);}});
// A delayed browser timer must never accept a post-deadline answer.
document.addEventListener('click',event=>{if(state.page==='active-quiz'&&quizExpired(state.session)&&event.target.closest('[data-answer],[data-action="next"],[data-action="prev"],[data-action="finish"]')){event.preventDefault();event.stopImmediatePropagation();rankingFinishQuiz();}},true);

var threadCache;
function conversationRows(){
  const {messages,users,nativeUid}=state,owner=ownerPreview();
  if(!nativeUid){threadCache=null;return [];}
  const markers=get('seenChats.'+nativeUid,{});
  const signature=JSON.stringify(markers);
  if(threadCache&&threadCache.messages===messages&&threadCache.users===users&&threadCache.uid===nativeUid&&threadCache.owner===owner&&threadCache.signature===signature)return threadCache.rows;
  const rows=messageThreads(messages||[],nativeUid,users||[],markers,owner);
  threadCache={messages,users,uid:nativeUid,owner,signature,rows};
  return rows;
}
function markThreads(threads){
  const key='seenChats.'+state.nativeUid,marks=get(key,{});
  let changed=false;
  for(const row of threads)if(row.unread.length){marks[row.threadUid]=seenThrough(row);changed=true;}
  return changed&&put(key,marks);
}
function activeThread(){
  return state.page==='messages'&&!ownerEligible()?state.nativeUid:state.page==='owner-messages'&&ownerPreview()?state.messageThreadUid:null;
}
function updateBell(){
  const bell=document.querySelector('.notification-bell');
  if(!bell)return;
  bell.querySelector('i')?.remove();
  bell.insertAdjacentHTML('beforeend',bellBadge());
}
function readVisibleChat(){
  const history=document.querySelector('.chat-history');
  if(!activeThread()||!history||!document.querySelector('[data-chat-end]')||document.hidden||state.overlay||history.scrollHeight-history.scrollTop-history.clientHeight>30)return;
  const rect=history.getBoundingClientRect();
  const nav=document.querySelector('.bottom-nav')?.getBoundingClientRect();
  if(rect.bottom>(nav&&nav.width>nav.height?nav.top:window.innerHeight)||rect.bottom<50)return;
  if(markThreads(conversationRows().filter(row=>row.threadUid===activeThread()))){
    updateBell();
    document.querySelector('[data-chat-end]')?.remove();
  }
}
document.addEventListener('scroll',readVisibleChat,true);
document.addEventListener('visibilitychange',readVisibleChat);
function inboxEvents(){
  const pending=new Set(ownerPreview()?pendingManualPayments(state.payments).map(p=>'payment:'+p.id):[]);
  const rows=readNotifications(localStorage,state.nativeUid).filter(n=>n.id!=='release:2.9.8'&&
    (n.target!=='payment-management'||pending.has(n.id)));
  for(const row of conversationRows()){
    const latest=row.lastIncoming;
    if(!latest)continue;
    const count=row.unread.length;
    rows.push({id:'chat:'+row.threadUid,thread:row.threadUid,title:row.name,body:count?count+' new message'+(count===1?'':'s'):'Conversation',createdAt:latest.createdAt,read:!count,target:'messages'});
  }
  return rows.sort((a,b)=>b.createdAt-a.createdAt);
}
function bellBadge(){
  const count=inboxEvents().filter(n=>!n.read).length;
  return count?`<i>${count>99?'99+':count}</i>`:'';
}
function refreshButton(){
  return '<button class="icon-btn" type="button" data-inbox-refresh aria-label="Refresh">'+uiIcon('↻')+'</button>';
}
function filters(group,options,selected){
  return `<div class="inbox-filters" role="group" aria-label="Filter ${group}">${options.map(([id,text])=>`<button data-${group}-filter="${id}" aria-pressed="${id===selected}">${text}</button>`).join('')}</div>`;
}
function notificationPage(){
  const events=inboxEvents(),unread=events.filter(n=>!n.read).length,selected=state.alertFilter||'all';
  const rows=events.filter(n=>selected==='all'||(selected==='unread'?!n.read:n.thread));
  let last='';
  return `${title('Notifications','','more')}
  <div class="inbox-toolbar">${filters('alerts',[['all','All'],['unread','Unread ('+unread+')'],['chat','Messages']],selected)}${refreshButton()}</div>
  ${unread?'<button class="link-button mark-read" data-notifications-read>Mark all as read</button>':''}
  <section class="inbox-feed">${rows.map(n=>{
    const day=dayLabel(n.createdAt),heading=last===day?'':'<h2>'+esc(day)+'</h2>';last=day;
    const icon={'payment-management':'card',messages:'message',tournaments:'🏆',sources:'folder',profile:'♛',settings:'⚙',quiz:'▣'}[n.target]||'▤';
    return `${heading}<button class="alert-row" data-notification-id="${esc(n.id)}">
      <span class="alert-icon">${uiIcon(icon)}</span><span class="alert-copy"><strong>${esc(n.title)}</strong><span>${esc(n.body)}</span>
      <time>${esc(clockLabel(n.createdAt))}</time></span>${n.read?'':'<span class="unread-dot" aria-label="Unread"></span>'}</button>`;
  }).join('')||'<div class="empty">'+(selected==='unread'?'All caught up':selected==='chat'?'No messages yet':'No notifications yet')+'</div>'}</section>`;
}
function dayLabel(time){
  const day=new Date(time),today=new Date();
  if(day.toDateString()===today.toDateString())return 'Today';
  today.setDate(today.getDate()-1);
  return day.toDateString()===today.toDateString()?'Yesterday':day.toLocaleDateString([],{month:'short',day:'numeric',year:'numeric'});
}
function clockLabel(time){
  return time?new Date(time).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'';
}
document.addEventListener('click',event=>{
  const t=event.target.closest('[data-alerts-filter],[data-threads-filter],[data-inbox-refresh],[data-chat-end],[data-notification-id],[data-notifications-read]');
  if(!t)return;
  if(t.hasAttribute('data-inbox-refresh')){
    if(t.disabled)return;
    t.disabled=true;
    if(window.ESAS_WEB&&window.NativeBridge?.loadMessages&&state.page!=='notifications')NativeBridge.loadMessages();
    else window.NativeBridge?.loadAccountData?.();
    setTimeout(()=>{t.disabled=false},2000);
    return;
  }
  if(t.hasAttribute('data-chat-end')){const h=document.querySelector('.chat-history');h.scrollTop=h.scrollHeight;readVisibleChat();return;}
  if(t.dataset.alertsFilter){state.alertFilter=t.dataset.alertsFilter;render();return;}
  if(t.dataset.threadsFilter){state.threadFilter=t.dataset.threadsFilter;render();return;}
  const all=t.hasAttribute('data-notifications-read');
  const chosen=inboxEvents().find(n=>n.id===t.dataset.notificationId);
  if(!all&&!chosen)return;
  if(chosen?.thread){
    if(ownerPreview()){state.messageThreadUid=chosen.thread;go('owner-messages');}
    else if(!ownerEligible())go('messages');
    return;
  }
  if(all)markThreads(conversationRows());
  const rows=readNotifications(localStorage,state.nativeUid);
  if(!put('notifications.'+state.nativeUid,rows.map(n=>({...n,read:all||n.read||n.id===chosen?.id})))){
    showNotice('Could not save read status.','Notifications');return;
  }
  if(chosen&&(['profile','sources','tournaments','settings','quiz'].includes(chosen.target)||(chosen.target==='payment-management'&&ownerPreview())))go(chosen.target);
  else render();
});

function notifyApp(event){try{return addNotification(localStorage,state.nativeUid,event);}catch{return false;}}


const entitlementBeforeNotifications=window.esasNative.entitlement;
window.esasNative.entitlement=function(raw){const current=JSON.parse(raw),key='activationSeen.'+state.nativeUid,previous=get(key,{}),event=activationEvent(current,previous);if(event)notifyApp(event);if(state.nativeUid)put(key,{paid:Number(current.paidUntil??current.accessUntil)||0,premium:Number(current.premiumUntil)||0});entitlementBeforeNotifications(raw);};
const tournamentBeforeNotifications=window.esasNative.tournament;
window.esasNative.tournament=function(raw){const d=JSON.parse(raw),t=d.tournament;if(t?.status==='live'&&t.endsAt>Date.now())notifyApp({id:'tournament:'+t.id,title:'Tournament started',body:t.title+' is open. Every account can join once.',target:'tournaments'});tournamentBeforeNotifications(raw);};
window.esasNative.tournamentChanged=function(){if(!document.hidden)loadTournament();};
const updateBeforeNotifications=window.esasNative.updateAvailable;
window.esasNative.updateAvailable=function(raw){const d=JSON.parse(raw);notifyApp({id:'update:'+d.versionCode,title:'App update available',body:d.versionName?`Version ${d.versionName} is ready to install.`:'A new app version is available.',target:'settings'});updateBeforeNotifications(raw);};
const sourcesBeforeNotifications=window.esasNative.publishedQuestions;
window.esasNative.publishedQuestions=function(raw){
  const items=JSON.parse(raw).items||[],uid=state.nativeUid;
  if(uid&&items.length){
    const key='announcedSources.'+uid;
    const known=new Set(get(key,readNotifications(localStorage,uid).filter(n=>n.id.startsWith('source:')).map(n=>n.id.slice(7))));
    const fresh=new Map();
    for(const q of items)if(q.sourceId&&!known.has(q.sourceId))fresh.set(q.sourceId,q.sourceFile||q.sourceId);
    if(fresh.size){
      const id=fresh.keys().next().value;
      const added=notifyApp({id:'source:'+id,title:fresh.size===1?'New study source':fresh.size+' new study sources',
        body:[...fresh.values()].slice(0,2).join(' · ')+(fresh.size>2?'…':''),target:'sources'});
      if(added)put(key,[...known,...fresh.keys()]);
    }
  }
  sourcesBeforeNotifications(raw);
};


document.addEventListener('click',event=>{if(!event.target.closest('[data-calculator-type]'))return;state.calcTyping=!state.calcTyping;render();document.querySelector('[data-calculator-expression]')?.focus();});
document.addEventListener('input',event=>{if(!event.target.hasAttribute('data-calculator-expression'))return;state.calcTemplate=null;state.calcExpression=event.target.value.replace(/√/g,'sqrt');state.calcCursor=event.target.selectionStart??state.calcExpression.length;});
document.addEventListener('keydown',event=>{if(event.target.hasAttribute('data-calculator-expression')&&event.key==='Enter'){event.preventDefault();calc('=');}});

setInterval(()=>{if(document.querySelector('.canon-face')&&state.calcPower!==false&&Date.now()-(state.calcLastInteraction||Date.now())>=420000){state.calcPower=false;state.calcHistory=[];render();}},10000).unref?.();

// Refresh published resources without navigating away or changing a live exam.
const catalogUpdates=deferredResourceCatalog(catalog=>{
  const previousSources=new Set(sourceRegistry.map(s=>s.id));
  setResourceCatalog(withDcPreview(catalog));refreshBankIndexes();
  state.quizSetup.subjects=normalizeSelectedSubjects(state.quizSetup.subjects,[...new Set(playableQuestions.map(q=>q.subject))]);
  const allowed=sourceIdsForSubjects(playableQuestions,state.quizSetup.subjects);
  state.quizSetup.sources=normalizeSelectedSources(state.quizSetup.sources.length?[...state.quizSetup.sources,...allowed.filter(id=>!previousSources.has(id))]:[],allowed);
  render();
},()=>['active-quiz','tournament-active','results','printable-exam','content-edit','source-organizer'].includes(state.page));
const catalogClient=createResourceCatalogClient({onCatalog:catalog=>catalogUpdates.receive(catalog)});
const refreshResources=()=>catalogClient.refresh().catch(()=>{});
function collapseSourceFolders(){
  if(!state.sourceExpanded.size)return;
  state.sourceExpanded.clear();
  render();
}
window.addEventListener?.('esas-resume',collapseSourceFolders);
window.addEventListener?.('pageshow',event=>{if(event.persisted)collapseSourceFolders();});
if(window.location&&typeof fetch==='function')refreshResources();
window.addEventListener?.('online',()=>{catalogUpdates.flush();refreshResources();});
window.addEventListener?.('esas-resume',()=>{catalogUpdates.flush();refreshResources();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){collapseSourceFolders();catalogUpdates.flush();refreshResources();}});
const goBeforeResourceRefresh=go;
go=function(page,confirmed=false){goBeforeResourceRefresh(page,confirmed);catalogUpdates.flush();};

// Printable workspace controls use the existing account and entitlement boundaries.
document.addEventListener('click',event=>{
 const t=event.target.closest('[data-exam-folder],[data-exam-new-folder],[data-exam-cancel-folder],[data-exam-start],[data-exam-open-picker],[data-exam-selected-only],[data-exam-select-page],[data-exam-clear-selection],[data-exam-picker-page]');if(!t)return;
 event.preventDefault();event.stopImmediatePropagation();const workspace=examWorkspace();stashExamDraft();
 try{
  if(t.hasAttribute('data-exam-folder')){workspace.path=normalizeExamPath(JSON.parse(t.dataset.examFolder));workspace.creatingFolder=false;render();return;}
  if(t.hasAttribute('data-exam-new-folder')){if(workspace.listAll)workspace.path=[];workspace.listAll=false;workspace.creatingFolder=true;render();document.querySelector('#exam-folder-form input')?.focus();return;}
  if(t.hasAttribute('data-exam-cancel-folder')){workspace.creatingFolder=false;render();return;}
  if(t.hasAttribute('data-exam-start')){
   const form=document.querySelector('#exam-form');if(form){form.elements.folder.value=workspace.path.length&&!workspace.listAll?workspace.path.join(' / '):'ESAS Practice Exams';form.elements.set.value=nextExamSet(savedExams(),normalizeExamPath(form.elements.folder.value));stashExamDraft();render();}
   document.querySelector('#exam-builder')?.scrollIntoView({behavior:'smooth',block:'start'});document.querySelector('#exam-form [name="title"]')?.focus({preventScroll:true});return;
  }
  if(t.hasAttribute('data-exam-open-picker'))workspace.manual.open=true;
  if(t.hasAttribute('data-exam-selected-only')){workspace.manual.selectedOnly=!workspace.manual.selectedOnly;workspace.manual.page=0;workspace.manual.search='';state.examPickerReset=true;}
  if(t.hasAttribute('data-exam-clear-selection'))workspace.manual.selected=[];
  if(t.hasAttribute('data-exam-picker-page')){workspace.manual.page=Math.max(0,Number(t.dataset.examPickerPage)||0);state.examPickerReset=true;}
  if(t.hasAttribute('data-exam-select-page')){const selected=new Set(workspace.manual.selected);document.querySelectorAll('[data-exam-select]').forEach(input=>selected.add(input.dataset.examSelect));workspace.manual.selected=[...selected];}
  render();
 }catch(error){showNotice(error.message,'Exam folders');}
},true);
document.addEventListener('submit',event=>{
 if(event.target.id!=='exam-folder-form')return;event.preventDefault();event.stopImmediatePropagation();
 try{const workspace=examWorkspace(),name=new FormData(event.target).get('folderName'),folders=readExamFolders(examStorage(),state.nativeUid),next=addExamFolder(folders,workspace.path,name);saveExamChanges(()=>saveExamFolders(examStorage(),state.nativeUid,next),()=>{workspace.path=normalizeExamPath([...workspace.path,name]);workspace.creatingFolder=false;const builder=document.querySelector('#exam-form');if(builder){builder.elements.folder.value=workspace.path.join(' / ');builder.elements.set.value=nextExamSet(savedExams(),workspace.path);stashExamDraft();}render();});}catch(error){showNotice(error.message,'Exam folders');}
},true);
document.addEventListener('change',event=>{
 if(event.target.hasAttribute('data-exam-select')){const selected=new Set(examWorkspace().manual.selected);if(event.target.checked)selected.add(event.target.dataset.examSelect);else selected.delete(event.target.dataset.examSelect);examWorkspace().manual.selected=[...selected];stashExamDraft();render();return;}
 if(event.target.closest('#exam-form')&&((event.target.name==='folder'&&event.target.form?.elements.exactMix?.checked)||['selectionMode','subjects','sources','type','count','setCount','setMode','exactMix','excludeSaved'].includes(event.target.name)||event.target.name.startsWith('subjectCount:'))){stashExamDraft();if(['subjects','count'].includes(event.target.name)){const draft=new URLSearchParams(state.examDraft),ids=draft.getAll('subjects'),total=Number(draft.get('count'));ids.forEach((id,i)=>draft.set('subjectCount:'+id,String(Math.floor(total/ids.length)+(i<total%ids.length?1:0))));state.examDraft=[...draft.entries()];state.examDraftPrepared=true;}examWorkspace().manual.page=0;render();}
});
document.addEventListener('input',event=>{
 if(event.target.hasAttribute('data-print-count')){refreshExamMix(event.target.form);stashExamDraft();return;}
 if(event.target.closest('#exam-form')&&['count','setCount'].includes(event.target.name)){stashExamDraft();const data=new FormData(event.target.closest('form')),summary=document.querySelector('.exam-selection-summary');if(summary&&data.get('selectionMode')==='manual')summary.textContent=`${examWorkspace().manual.selected.length} selected · Select exactly ${Number(data.get('count'))*(data.get('setMode')==='different'?Number(data.get('setCount')):1)} questions for this configuration.`;return;}
 if(!event.target.hasAttribute('data-exam-search'))return;const workspace=examWorkspace(),position=event.target.selectionStart;workspace.manual.search=event.target.value;workspace.manual.page=0;state.examPickerReset=true;stashExamDraft();render();const input=document.querySelector('[data-exam-search]');input?.focus({preventScroll:true});if(position!==null)input?.setSelectionRange(position,position);
});
const authBeforeExamWorkspace=window.esasNative.auth;
window.esasNative.auth=function(raw){if((JSON.parse(raw).uid||null)!==state.nativeUid){state.examWorkspace=null;state.examDraft=null;state.examDraftUid=null;state.examPreviewId=null;state.lastRenderedPage=null;}authBeforeExamWorkspace(raw);};

state.calcPosition=get('calcPosition',{});
installFloatingCalculator(state,()=>{saveAppearance();put('calcPosition',state.calcPosition);});
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-subscription-plans]');if(!button)return;
 if(button.hasAttribute('data-subscription-plans')){event.preventDefault();event.stopImmediatePropagation();state.overlay=null;go('support');return;}
},true);

document.addEventListener('toggle',event=>{
 if(event.target.isConnected&&event.target.dataset?.examSection==='filters')examWorkspace().manual.filtersOpen=event.target.open;
},true);

// Bulk choices retain an explicitly empty draft until the learner selects again.
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-exam-toggle-choices]');if(!button)return;
 const field=button.dataset.examToggleChoices;if(!['subjects','sources'].includes(field))return;
 event.preventDefault();event.stopImmediatePropagation();
 const inputs=[...document.querySelectorAll(`#exam-form input[name="${field}"]`)];
 const checked=!inputs.every(input=>input.checked);
 for(const input of inputs)input.checked=checked;
 stashExamDraft();
 if(field==='subjects'){
  const draft=new URLSearchParams(state.examDraft);
  for(const key of [...draft.keys()])if(key.startsWith('subjectCount:'))draft.delete(key);
  state.examDraft=[...draft.entries()];state.examDraftPrepared=true;
 }
 render();
},true);

document.addEventListener('click',event=>{
 const button=event.target.closest('[data-calculator-options],[data-calculator-minimize]');if(!button)return;
 if(button.hasAttribute('data-calculator-options')){state.calcOptionsOpen=!state.calcOptionsOpen;state.calcMinimized=false;}
 else state.calcMinimized=!state.calcMinimized;
 render();
});

installAppZoom(state,saveAppearance,render);
// Account study data is deliberately separate from device appearance and owner config.
function finishNoteSave(result,id){
  state.pendingNoteSave=id;
  afterStudySave(result,saved=>{
    state.pendingNoteSave=saved?null:id;
    if(!saved){render();return;}
    state.noteDraft=null;state.editNote=null;go('notes');
  });
}
function loadAccountStudy(){
  state.practicePending=null;
  const defaults={session:null,lastResult:null,quizLibrary:[],quizHistory:[],topicStats:{},rankProgress:{},rankSessions:{},notes:[],bookmarks:[],lessonBookmarks:[],customSourceFolders:[],profileDetails:{}};
  for(const [key,value] of Object.entries(defaults))state[key]=get(key,value);
  state.quizLibrary=migrateQuizLibrary(state.quizLibrary,state.session,state.lastResult);
  if(state.session?.mode!=='ranked'&&state.session?.ids&&!state.session.libraryId){
    const entry=state.quizLibrary.find(x=>x.status!=='Completed'&&JSON.stringify(x.session.ids)===JSON.stringify(state.session.ids));
    if(entry)state.session.libraryId=entry.id;
  }
  state.rankProgress=migrateRankProgress(state.rankProgress,rankSubjectIds);
  resetReviewer();resetMore();state.quizPreferences=quizPreferences(get(quizPreferencesKey(),null));state.renameQuizId=null;state.quizBrowse={};delete state.quizSetup.mixCounts;delete state.quizSetup.exactMix;delete state.quizSetup.quizName;
  state.entitlementReady=false;clearTimeout(draftTimer);state.legacyOcrAvailable=false;state.legacyOcrText='';state.libraryQuery='';state.librarySubject='';state.librarySource='';state.libraryPage=0;state.pendingNoteSave=null;state.backupPreview=null;state.scanOperation=null;state.accountStatus=null;state.noteDraft=get('noteDraft',null);state.ocrDraft=get('ocrDraft',null);state.offlineState='unavailable';state.offlineUpdate=false;state.backPages=[];state.editNote=null;state.scanText=state.ocrDraft?.text||'';state.pickedResourceName='';
}
function storageBanner(){
  const status=studyStore.status();if(state.committingQuiz)return '<div class="notice" role="status">Saving quiz results…</div>';if(!status.uid||status.saving||(!status.dirty&&!status.unreadable&&!status.conflict))return '';
  return `<div class="notice storage-warning" role="alert"><strong>${status.conflict?'Another tab changed your study data. Export your work before refreshing this tab.':status.unreadable?'Saved study data could not be read. The original record has been preserved.':'Changes are not saved. Keep this screen open until you save or export your work.'}</strong><div class="recovery-actions">${!status.unreadable&&!status.conflict?'<button class="btn secondary" data-study-retry>Retry saving</button>':''}<button class="btn secondary" data-study-export>Export local backup</button></div></div>`;
}
function studyRecoveryPanel(){
  let legacy=false;try{legacy=Object.keys(studyStore.legacy()).length>0;}catch{}
  const empty=studyStore.canRecoverLegacy();
  return `<section class="study-recovery-controls"><h3>Study data on this device</h3><p class="small muted">Your study history is separate for each signed-in account. Appearance stays on this device.</p><div class="recovery-actions"><button class="btn secondary" data-study-export>Export local backup</button><button class="btn secondary" data-study-import>Restore JSON backup</button>${legacy&&empty?'<button class="btn secondary" data-study-recover>Recover previous device history</button>':''}</div>${legacy?'<p class="small muted">Previous device-wide history is preserved. Recover it only if it belongs to you. Recovery is available for an empty account and never deletes the original.</p>':''}</section>`;
}
function recoverLegacyStudy(){
  try{afterStudySave(studyStore.recoverLegacy(),saved=>{if(saved){loadAccountStudy();showNotice('Previous device history recovered. The original records are unchanged.');}else render();});}catch{showNotice('Previous device history could not be read. The original records have not been changed.');}
}
function exportStudyBackup(){
  if(!state.nativeUid)return;
  try{
    const backup=JSON.parse(studyStore.export());
    if(state.session&&!state.pendingCompletion)backup.unsavedSession=state.session;
    if(!Object.hasOwn(backup.data,'restoredExamLibrary'))backup.printableExams=examStorage().getItem(`esas.examLibrary.${state.nativeUid}`);
    if(!Object.hasOwn(backup.data,'restoredExamFolders'))backup.examFolders=examStorage().getItem(`esas.examFolders.${state.nativeUid}`);
    const json=JSON.stringify(backup),filename='ESAS-study-backup.json';
    if(window.NativeBridge&&!window.ESAS_WEB){NativeBridge.saveStudyBackup(json);return;}
    const url=URL.createObjectURL(new Blob([json],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
  }catch(error){showNotice(error.message||'Unable to export this backup.','Study backup');}
}
function attemptQuestion(session,id){return (session.questions||questionBank).find(q=>q.id===id);}
function requestQuizSubmission(){
  const session=state.session;if(!session||state.pendingCompletion||session.recoveryExpired||session.recovered&&session.mode==='ranked')return;
  if(quizExpired(session)){rankingFinishQuiz();return;}
  session.attemptId ||= session.libraryId || quizId();
  const answered=session.ids.filter(id=>Number.isInteger(session.answers[id])).length;
  askConfirmation(`Submit this attempt? ${answered} answered, ${session.ids.length-answered} unanswered, ${(session.reviewMarks||[]).length} marked for review.`,{type:'submit-quiz',attemptId:session.attemptId});
}
function questionNavigator(session){
  const key=(session.attemptId||session.libraryId||'quiz')+':'+session.ids[session.index];
  const open=state.questionNavigation?.key===key&&state.questionNavigation.open;
  return `<details class="question-navigation" data-nav-question="${esc(key)}" ${open?'open':''}><summary data-question-summary><span>Question navigation</span><small>${session.index+1} / ${session.ids.length}</small></summary><p class="small muted navigation-legend">✓ Answered · ⚑ Marked · Highlighted: current</p><div class="question-grid">${session.ids.map((id,index)=>{const answered=Number.isInteger(session.answers[id]),marked=session.reviewMarks?.includes(id);return `<button class="pill ${index===session.index?'active':''}" data-question-index="${index}" aria-label="Question ${index+1}, ${answered?'answered':'unanswered'}${marked?', marked for review':''}" ${index===session.index?'aria-current="step"':''}>${index+1}${answered?' ✓':''}${marked?' ⚑':''}</button>`;}).join('')}</div></details>`;
}
function coachReport(){
 const type=state.coachType||'All';
 return studyCoach(spaceQuizLibrary(),availableQuestions(),{...state.quizSetup,type});
}
function studyDetails(){
 const report=coachReport(),{total,weeks,subjects:rows,types,repeated,questions,reviews}=report;
 const focus=report.topics.filter(row=>row.priority&&row.accuracy<80).slice(0,3);
 const label=row=>esc(subject(row.subject).name);
 const metric=row=>row.answered?`${row.accuracy}% · ${row.correct}/${row.answered}`:'No answers';
 const rowView=(row,name)=>`<div class="coach-row">
  <div><strong>${name}</strong><span>${metric(row)}</span></div>
  <div class="meter"><i style="width:${row.accuracy}%"></i></div>
  ${row.items.size<5?`<small>${row.items.size} of 5 distinct questions</small>`:''}
 </div>`;
 const [current,previous]=weeks,delta=current.accuracy-previous.accuracy;
 const trend=current.answered>=5&&previous.answered>=5?`${delta>0?'+':''}${delta} percentage points`:'5 completed answers per week needed';
 const gap=types.filter(row=>row.items.size>=5).sort((a,b)=>a.accuracy-b.accuracy);
 const compare=gap.length===2&&gap[0].accuracy!==gap[1].accuracy?`<p>${esc(gap[0].type)} trails by ${gap[1].accuracy-gap[0].accuracy} percentage points</p>`:'';
 const count=questions.length;
 return `${title('Study Coach',total.answered?`${total.answered} answer${total.answered===1?'':'s'} · Saved practice`:'Study progress','home')}
 <div class="coach">
  <section class="coach-plan">
   <div class="coach-head"><h2>Today’s practice</h2><span>${new Date().toLocaleDateString(undefined,{month:'short',day:'numeric'})}</span></div>
   <div class="coach-types" role="group" aria-label="Practice type">${['All','Terminology','Solving'].map(type=>`<button data-coach-type="${type}" aria-pressed="${(state.coachType||'All')===type}">${type}</button>`).join('')}</div>
   ${count?`<h3>${questions.every(q=>q.topic===questions[0].topic&&q.subject===questions[0].subject)?esc(questions[0].topic||subject(questions[0].subject).name):questions.every(q=>q.subject===questions[0].subject)?esc(subject(questions[0].subject).name):'Mixed practice'}</h3>
    <p>${reviews} due for review · ${count-reviews} new</p>
    <button class="btn wide" data-coach-start>Practice ${count} question${count===1?'':'s'} ${uiIcon('arrow')}</button>`:'<p>No new or due questions match your filters.</p>'}
   <button class="link-button" data-go="practice">Subjects &amp; sources ›</button>
  </section>
  ${total.answered?`<section><div class="coach-head"><h2>Accuracy</h2><span>${metric(total)}</span></div>
   ${types.map(row=>rowView(row,esc(row.type))).join('')}${compare}</section>
  <section><h2>Weekly trend</h2><div class="coach-week"><div>Last 7 days<strong>${metric(current)}</strong></div><div>Previous 7 days<strong>${metric(previous)}</strong></div></div><small>${trend} · Finished quizzes</small></section>
  ${focus.length?`<section><h2>Topics to review</h2>${focus.map(row=>rowView(row,esc(row.topic||'General')+' · '+label(row))).join('')}</section>`:''}
  ${repeated.length?`<section><h2>Repeated mistakes</h2>${repeated.slice(0,3).map(({item,misses})=>`<details><summary>${esc(item.topic||subject(item.subject).name)} · ${misses} misses</summary><p>${esc(item.prompt)}</p></details>`).join('')}</section>`:''}
  <section><h2>Subjects</h2>${rows.map(row=>rowView(row,label(row))).join('')}</section>`:
  '<section><h2>Study progress</h2><p>Answer five different questions in a topic to see where to focus.</p></section>'}
  <button class="btn secondary wide" data-go="quiz">Saved quizzes</button>
 </div>`;
}

function startCoach(){
 if(state.page!=='study-details'||state.pendingCompletion||state.committingQuiz)return;
 const {questions}=coachReport();
 if(!questions.length){render();return;}
 archiveActiveQuiz();
 const setup={subjects:[...new Set(questions.map(q=>q.subject))],sources:[...new Set(questions.map(q=>q.sourceId))],
  type:'All',practice:true,count:questions.length,shuffleChoices:state.quizSetup.shuffleChoices};
 beginPractice(questions,setup,'Daily review');

}
// One shared back operation for Android and browser navigation.
function studyBack(){
  if(!state.overlay&&state.page==='owner-messages'&&state.messageThreadUid){state.messageThreadUid='';render();return true;}
  if(state.overlay){state.overlay=null;state.confirmAction=null;state.notice=null;render();return true;}
  if(state.page==='active-quiz'&&state.session){askConfirmation('Leave this quiz? Progress remains saved and timed exams continue counting down.',{type:'leave-quiz',page:'quiz'});return true;}
  const previous=state.backPages?.pop();
  if(previous){const history=[...state.backPages];rankingGo(previous,true);state.backPages=history;return true;}
  if(!['home','welcome'].includes(state.page)){rankingGo(state.nativeUid?'home':'welcome',true);return true;}
  return false;
}
window.esasBack=studyBack;
window.addEventListener?.('popstate',()=>{if(studyBack()&&window.history?.pushState)window.history.pushState({esas:true},'');});
window.addEventListener?.('pagehide',()=>{if(state.nativeUid&&!state.pendingCompletion)archiveActiveQuiz();});
window.addEventListener?.('esas-background',()=>{if(state.nativeUid&&!state.pendingCompletion)archiveActiveQuiz();});
window.addEventListener?.('esas-resume',()=>{
  if(!state.nativeUid||state.pendingCompletion||!state.session)return;
  if(quizExpired(state.session)){rankingFinishQuiz();return;}
  if(state.page==='active-quiz'&&!state.session.segmentStartedAt){state.session.segmentStartedAt=Date.now();rankingSaveSession();render();}
});
document.addEventListener('visibilitychange',()=>{
  if(!state.nativeUid||state.pendingCompletion)return;
  if(document.hidden)archiveActiveQuiz();
  else if(quizExpired(state.session))rankingFinishQuiz();
  else if(state.page==='active-quiz'&&state.session){state.session.segmentStartedAt=Date.now();rankingSaveSession();}
});
if(window.history?.pushState)window.history.pushState({esas:true},'');
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-study-retry],[data-study-export],[data-study-recover],[data-question-index],[data-question-mark]');if(!target)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(target.hasAttribute('data-study-export')){exportStudyBackup();return;}
  if(target.hasAttribute('data-study-recover')){askConfirmation('Recover previous device history into this account? Continue only if this history belongs to you. Original records will remain unchanged.',{type:'recover-study'});return;}
  if(target.hasAttribute('data-study-retry')){if(state.pendingNoteSave){finishNoteSave(studyStore.update({noteDraft:null}),state.pendingNoteSave);return;}if(state.pendingCompletion){rankingFinishQuiz();return;}afterStudySave(studyStore.flush(),()=>render());return;}
  const session=state.session;if(!session||state.pendingCompletion||session.recoveryExpired||session.recovered&&session.mode==='ranked')return;
  if(quizExpired(session)){rankingFinishQuiz();return;}
  if(target.hasAttribute('data-question-index')){const index=Number(target.dataset.questionIndex);if(!Number.isInteger(index)||index<0||index>=session.ids.length)return;if(session.index!==index)state.practicePending=null;session.index=index;}
  else{const id=session.ids[session.index],marks=new Set(session.reviewMarks||[]);if(marks.has(id))marks.delete(id);else marks.add(id);session.reviewMarks=[...marks];}
  rankingSaveSession();render();
},true);

window.addEventListener?.('beforeunload',event=>{if(studyStore.status().dirty){event.preventDefault();event.returnValue='';}});

function recommendationsView(){
 const row=recommendedTopics(spaceQuizLibrary(),availableQuestions()).find(r=>r.incorrect/r.answered>.2);
 if(!row)return '';
 return `<button class="coach-hint" data-recommend-topic="${esc(row.topic)}" data-recommend-subject="${esc(row.subject)}"><strong>Review · ${esc(row.topic||subject(row.subject).name)}</strong><span>${row.incorrect} incorrect of ${row.answered} answered ›</span></button>`;
}
function startTopicPractice(subjectId,topic){
 const pool=availableQuestions().filter(q=>q.subject===subjectId&&q.topic===topic);
 if(!pool.length){showNotice('No scored questions are currently available for this topic. Browse source questions or choose another topic.','Topic practice');return;}
 state.quizSetup={...state.quizSetup,subjects:[subjectId],sources:[...new Set(pool.map(q=>q.sourceId))],type:'All',topic};
 go('practice');
}
document.addEventListener('click',event=>{
 const type=event.target.closest('[data-coach-type]')?.dataset.coachType;
 if(type&&state.page==='study-details'){
  state.coachType=type;render();
  document.querySelector('.coach-types [aria-pressed=true]')?.focus({preventScroll:true});
  return;
 }
 if(event.target.closest('[data-coach-start]')){startCoach();return;}
 const target=event.target.closest('[data-topic-practice],[data-clear-topic],[data-recommend-topic],[data-saved-question]');if(!target)return;
 if(target.hasAttribute('data-topic-practice')){startTopicPractice(state.subject,state.topic||subject(state.subject).topics[0]);return;}
 if(target.hasAttribute('data-clear-topic')){delete state.quizSetup.topic;render();return;}
 if(target.hasAttribute('data-recommend-topic')){startTopicPractice(target.dataset.recommendSubject,target.dataset.recommendTopic);return;}
 const q=questionIndex.get(target.dataset.savedQuestion);if(!q||!visibleQuestionBank().some(item=>item.id===q.id))return;
 const rows=reviewerBookmarks();
 locateReview(q,rows.some(item=>item.id===q.id)?rows:[q],state.page);
});

function captureNoteDraft(){
 const form=document.querySelector('#note-form');
 if(state.pendingNoteSave||state.page!=='note-edit'||!form||state.noteDraft?.uid!==state.nativeUid||state.noteDraft.id!==state.editNote)return;
 const values=new FormData(form);
 state.noteDraft.values={...state.noteDraft.values,title:String(values.get('title')||''),body:String(values.get('body')||''),folder:String(values.get('folder')||'General'),formula:String(values.get('formula')||''),pinned:!!values.get('pinned')};
}

function captureEditorDrafts(){
 captureNoteDraft();
 const text=document.querySelector('#scan-text');
 if(state.nativeUid&&state.page==='scanner'&&text){state.scanText=text.value;if(state.ocrDraft?.text!==text.value)state.ocrDraft={text:text.value,updatedAt:Date.now()};}
}
function flushEditorDrafts(){
 clearTimeout(draftTimer);if(!state.nativeUid)return;
 captureEditorDrafts();
 const values={};
 if(!state.pendingNoteSave&&state.noteDraft?.uid===state.nativeUid&&JSON.stringify(state.noteDraft)!==JSON.stringify(get('noteDraft',null)))values.noteDraft=state.noteDraft;
 if(state.ocrDraft&&JSON.stringify(state.ocrDraft)!==JSON.stringify(get('ocrDraft',null)))values.ocrDraft=state.ocrDraft;
 if(Object.keys(values).length)studyStore.update(values);
}
function noteDraftPanel(){return state.noteDraft?`<section class="notice"><strong>Unfinished note</strong><p>${esc(state.noteDraft.values.title||'Untitled note')}</p><button class="btn secondary" data-note-resume>Resume draft</button><button class="link-button" data-note-discard>Discard draft</button></section>`:'';}
document.addEventListener('input',event=>{
 if(event.target.closest?.('#note-form')||event.target.id==='scan-text'){
  captureEditorDrafts();clearTimeout(draftTimer);draftTimer=setTimeout(()=>{flushEditorDrafts();if(studyStore.status().dirty)render();},500);draftTimer?.unref?.();
 }
});
for(const event of ['pagehide','esas-background'])window.addEventListener?.(event,flushEditorDrafts);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushEditorDrafts();});
function acceptBackup(raw,uid){
 if(uid!==state.nativeUid)return;
 try{state.backupPreview=parseStudyBackup(raw,uid,questionBank);state.overlay='backup';render();}catch(error){showNotice(error.message,'Cannot restore backup');}
}
window.esasNative.backupPicked=raw=>{const x=JSON.parse(raw);if(x.uid!==state.nativeUid)return;if(x.error)showNotice(x.error,'Backup');else acceptBackup(x.text,x.uid);};
window.esasNative.draft=raw=>{const x=JSON.parse(raw);if(x.uid!==state.nativeUid)return;if(x.error){showNotice(x.error,'OCR draft');return;}if(x.legacy){state.legacyOcrText=x.text;askConfirmation('Recover the previous shared OCR draft? Continue only if it belongs to you. The original will remain unchanged.',{type:'recover-ocr'});return;}if(!state.ocrDraft&&!state.scanText){if(x.text)replaceOcrText(x.text);}state.legacyOcrAvailable=!!x.legacyAvailable;if(state.page==='scanner')render();};
window.esasNative.scan=raw=>{const x=JSON.parse(raw);if(x.uid!==state.nativeUid||x.operationId!==state.scanOperation)return;if(x.error){state.scanOperation=null;showNotice(x.error,'Scanner');return;}state.scanOperation=null;replaceOcrText(x.text||'');if(!state.scanText.trim())showNotice('No text was recognized. Try a clearer page.','Scanner');else go('scanner');};
window.esasNative.scanProgress=raw=>{const x=JSON.parse(raw);if(x.uid!==state.nativeUid||x.operationId!==state.scanOperation)return;state.scanProgress=x;render();};
window.esasNative.accountStatus=raw=>{const x=JSON.parse(raw);if(x.uid!==state.nativeUid)return;state.accountStatus=x;render();};
function pickBackup(){
 if(!state.nativeUid)return;
 if(window.NativeBridge&&!window.ESAS_WEB){NativeBridge.pickStudyBackup();return;}
 const uid=state.nativeUid,input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.onchange=async()=>{const file=input.files?.[0];if(!file)return;try{if(file.size>MAX_BACKUP_BYTES)throw Error('Choose a backup no larger than 20 MiB.');acceptBackup(await file.text(),uid);}catch(error){if(state.nativeUid===uid)showNotice(error.message,'Backup');}};input.click();
}
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-note-resume],[data-note-discard],[data-study-import],[data-backup-restore],[data-ocr-cancel],[data-ocr-recover],[data-account-retry],[data-note-question],[data-question-note]');if(!el)return;
 if(el.hasAttribute('data-study-import')){pickBackup();return;}
 if(el.hasAttribute('data-backup-restore')){try{const preview=state.backupPreview,uid=state.nativeUid;const restored=restoreStudyBackup(studyStore,localStorage,preview,uid);afterStudySave(restored,()=>{loadAccountStudy();state.overlay=null;showNotice('Backup restored. Saved purchases and account access were not changed.','Restored');})?.catch(error=>{if(uid===state.nativeUid)showNotice(error.message,'Cannot restore backup');});}catch(error){showNotice(error.message,'Cannot restore backup');}return;}
 if(el.hasAttribute('data-note-resume')&&state.noteDraft){state.editNote=state.noteDraft.id;go('note-edit');return;}
 if(el.hasAttribute('data-note-discard')){askConfirmation('Discard this unfinished note? Your saved notes are kept.',{type:'discard-note-draft'});return;}
 if(el.hasAttribute('data-ocr-cancel')){NativeBridge.cancelScan?.();state.scanOperation=null;state.scanProgress=null;render();return;}
 if(el.hasAttribute('data-ocr-recover')){NativeBridge.loadLegacyDraft?.();return;}
 if(el.hasAttribute('data-account-retry')){NativeBridge.loadAccountData?.();return;}
 if(el.hasAttribute('data-note-question')){const q=questionIndex.get(el.dataset.noteQuestion);if(q&&visibleQuestionBank().some(x=>x.id===q.id)){state.subject=q.subject;state.reviewSource=q.sourceId;state.reviewTopic='All';state.reviewIndex=reviewQuestions().findIndex(x=>x.id===q.id);go('question-library');}else showNotice('This question is unavailable. The saved reference remains in your note.');return;}
 if(el.hasAttribute('data-question-note')){const q=attemptQuestion(state.session||{},el.dataset.questionNote)||questionIndex.get(el.dataset.questionNote);if(!q)return;if(state.noteDraft){showNotice('Resume or discard your existing draft first.','Note draft');return;}state.editNote=null;state.noteDraft={uid:state.nativeUid,id:null,values:{title:'Question note',body:'',folder:'Quiz Mistakes',formula:'',pinned:false,questionId:q.id,questionExcerpt:q.prompt}};put('noteDraft',state.noteDraft);go('note-edit');}
});
document.addEventListener('click',event=>{
 if(!event.target.closest('[data-action="confirm-ok"]'))return;
 if(state.confirmAction?.type==='discard-note-draft'){event.preventDefault();event.stopImmediatePropagation();afterStudySave(studyStore.update({noteDraft:null}),saved=>{if(saved){state.noteDraft=null;state.overlay=null;state.confirmAction=null;go('notes');}else render();});}
 if(state.confirmAction?.type==='recover-ocr'){event.preventDefault();event.stopImmediatePropagation();replaceOcrText(state.legacyOcrText||'');state.overlay=null;state.confirmAction=null;go('scanner');}
},true);

function accountStatusPanel(){const x=state.accountStatus;if(!x)return '';const labels={loading:'Checking account access…',cached:'Cached account data',fresh:'Account access checked online',failed:'Could not check account access. Existing expiry rules still apply.'};return `<div class="account-status-strip ${x.status==='failed'?'status-failed':''}"><div><strong>Account connection</strong><small role="status">${esc(labels[x.status]||'Account status unavailable')}</small></div><button class="link-button" data-account-retry aria-label="Check account access again">↻ Check again</button></div>`;}

function explanationView(q){if(!SHOW_QUESTION_EXPLANATIONS)return '';const approved=reviewedExplanation(q);return approved?`<section class="notice"><strong>Reviewed explanation</strong><p>${esc(approved.explanation)}</p>${approved.formula?`<p>Formula: ${esc(approved.formula)}</p>`:''}<small>Reviewed ${esc(approved.reviewDate)} · ${approved.references.map(r=>esc(r.title+' · '+r.edition+' · p. '+r.page)).join('; ')}</small></section>`:q.explanation?`<section class="notice"><strong>Source explanation · review status not recorded</strong><p>${esc(q.explanation)}</p></section>`:'';}
function questionResult(q){
 const src=sourceIndex.get(q.sourceId);
 return `<button class="action-row rv-question" data-search-question="${esc(q.id)}"><span class="grow"><small>${esc(subject(q.subject).name)} · ${esc(q.type)}${isScorableQuestion(q)?'':' · Review only'}</small><strong>${esc(q.prompt)}</strong><small>${esc(src?.title||q.sourceId)}${q.number?' · #'+esc(q.number):''}</small></span><span>${state.bookmarks.includes(q.id)?'★':'›'}</span></button>`;
}
function questionFilters(){
 return {query:state.libraryQuery,subject:state.librarySubject,source:state.librarySource,topic:state.libraryTopic,type:state.libraryType,marked:state.libraryMarked,bookmarks:state.bookmarks,page:state.libraryPage};
}
function questionResults(bank){
 const found=searchQuestions(bank,questionFilters());
 return `<div class="rv-line"><p role="status">${found.total} results · page ${found.page+1} of ${found.pages}</p><button class="link-button" data-rv-reset>Reset</button></div>
 ${found.rows.map(questionResult).join('')||'<p class="empty">No matching questions. Try another term or broaden the filters.</p>'}
 ${found.pages>1?`<div class="row"><button class="btn secondary grow" data-search-page="${found.page-1}" ${found.page===0?'disabled':''}>Previous</button><button class="btn secondary grow" data-search-page="${found.page+1}" ${found.page+1>=found.pages?'disabled':''}>Next</button></div>`:''}`;
}
function questionSearchView(){
 const bank=visibleQuestionBank(),ids=new Set(bank.filter(q=>!state.librarySubject||q.subject===state.librarySubject).map(q=>q.sourceId));
 const sources=sourceRegistry.filter(s=>ids.has(s.id));
 const options=(rows,current)=>rows.map(([id,label])=>`<option value="${esc(id)}" ${current===id?'selected':''}>${esc(label)}</option>`).join('');
 return `${title('Questions','',state.libraryBack||'reviewer')}
 <form id="question-search-form">
 <div class="print-find"><input aria-label="Question text" name="query" type="search" value="${esc(state.libraryQuery||'')}" placeholder="Question text or topic"><button class="btn" type="submit">Search</button></div>
 <div class="rv-controls"><select aria-label="Subject" name="subject"><option value="">All subjects</option>${options(spaceSubjects().map(s=>[s.id,s.name]),state.librarySubject)}</select>
 <select aria-label="Question type" name="type">${options([['','All types'],['Terminology','Terminology'],['Solving','Solving']],state.libraryType)}</select></div>
 <select aria-label="Source" name="source"><option value="">All sources</option>${options(sources.map(s=>[s.id,s.title]),state.librarySource)}</select>
 <div class="rv-tabs">${[['','All'],['scored','Scored'],['held','Review only'],['saved','Saved']].map(([id,label])=>`<button type="button" data-rv-marked="${id}" aria-pressed="${(state.libraryMarked||'')===id}">${label}</button>`).join('')}</div>
 ${state.libraryTopic?`<button class="pill active" type="button" data-rv-topic-clear>${esc(state.libraryTopic)} ×</button>`:''}</form>
 <section data-question-results>${questionResults(bank)}</section>`;
}
function attemptHistoryView(){
 const rows=historyEntries(spaceQuizLibrary(),{mode:state.historyMode||'all',query:state.historyQuery||''}),first=rows[0],second=rows[1];
 return `${title('Completed attempts','SAVED HISTORICAL RESULTS','quiz')}<form id="history-filter-form"><label class="field">Find attempts<input name="query" value="${esc(state.historyQuery||'')}"></label><label class="field">Mode<select name="mode">${['all','practice','retry'].map(mode=>`<option ${state.historyMode===mode?'selected':''}>${mode}</option>`).join('')}</select></label><button class="btn secondary">Filter history</button></form>${comparableAttempts(first,second)?`<section class="notice"><strong>Latest comparable attempts</strong><p>${second.result.correct}/${second.result.total} → ${first.result.correct}/${first.result.total}. Same question set and mode.</p></section>`:'<p class="small muted">Comparison requires two completed, non-retry attempts with the same question set and mode.</p>'}${rows.map(row=>`<button class="action-row" data-open-quiz="${esc(row.id)}"><span class="grow"><strong>${esc(savedQuizName(row))} · ${row.result.correct}/${row.result.total}</strong><small>${esc(row.result.mode)} · ${row.result.unanswered??row.result.ids.filter(id=>row.result.answers[id]===undefined).length} unanswered · ${row.result.seconds||0}s · ${new Date(row.result.finishedAt).toLocaleString()}</small></span></button>`).join('')||'<p class="empty">No completed attempts match.</p>'}`;
}
document.addEventListener('submit',event=>{
 if(event.target.id==='question-search-form'){event.preventDefault();runQuestionSearch(event.target);render();}
 if(event.target.id==='history-filter-form'){event.preventDefault();const f=new FormData(event.target);state.historyQuery=String(f.get('query')||'');state.historyMode=String(f.get('mode')||'all');render();}
});
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-diagram-open],[data-diagram-zoom],[data-calculator-expanded],[data-search-page],[data-search-question]');if(!el)return;
 if(el.hasAttribute('data-search-page')){state.libraryPage=Number(el.dataset.searchPage);render();document.querySelector('[data-question-results]')?.scrollIntoView({block:'start'});return;}
 if(el.hasAttribute('data-search-question')){
  const fromTopic=state.page==='lesson';
  const rows=matchingQuestions(visibleQuestionBank(),fromTopic?{subject:state.subject,topic:state.topic}:questionFilters());
  const q=rows.find(q=>q.id===el.dataset.searchQuestion);if(!q)return;
  state.questionSearchScroll=window.scrollY;locateReview(q,rows,state.page);return;
 }
 if(el.hasAttribute('data-calculator-expanded')){state.calcExpandedControls=!state.calcExpandedControls;render();positionFloatingCalculator(state);return;}
 if(el.hasAttribute('data-diagram-open')){const q=(state.session?.questions||[]).find(q=>q.id===el.dataset.diagramOpen)||(state.lastResult?.questions||[]).find(q=>q.id===el.dataset.diagramOpen)||questionIndex.get(el.dataset.diagramOpen);if(q&&questionDiagram(q)){state.diagramQuestion=q;state.diagramZoom=100;state.overlay='diagram';render();}return;}
 state.diagramZoom=el.dataset.diagramZoom==='fit'?100:Math.max(50,Math.min(400,(state.diagramZoom||100)+(el.dataset.diagramZoom==='in'?25:-25)));render();
});
let diagramDrag=null;
document.addEventListener('pointerdown',event=>{const pan=event.target.closest?.('.diagram-pan');if(!pan||event.target.closest('button'))return;diagramDrag={el:pan,x:event.clientX,y:event.clientY,left:pan.scrollLeft,top:pan.scrollTop};pan.setPointerCapture?.(event.pointerId);});
document.addEventListener('pointermove',event=>{if(!diagramDrag)return;diagramDrag.el.scrollLeft=diagramDrag.left+diagramDrag.x-event.clientX;diagramDrag.el.scrollTop=diagramDrag.top+diagramDrag.y-event.clientY;});
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,()=>{diagramDrag=null;});

function replaceOcrText(text){
 state.scanText=text;state.ocrDraft={text,updatedAt:Date.now()};
 const field=document.querySelector('#scan-text');if(field)field.value=text;
 put('ocrDraft',state.ocrDraft);
}

document.addEventListener('click',event=>{
 if(!event.target.closest('[data-recovery-resume]'))return;
 const s=state.session;if(!s?.recovered||s.originalMode==='ranked'||s.mode==='ranked')return;
 if(s.recoveryExpired||s.deadlineAt&&s.deadlineAt<=Date.now()){s.recoveryExpired=true;rankingSaveSession();render();return;}
 s.recovered=false;s.segmentStartedAt=Date.now();rankingSaveSession();render();
});

// Activation management stays separate from study data and subscription state.
function submitActivationCode(form){
 if(!ownerEligible()||state.codeBusy)return;
 const kind=String(form.get('kind')||'pro'),days=kind==='printable-exam'?0:Number(form.get('days')),expiresAt=Date.parse(`${form.get('expires')}T23:59:59`);
 if(!Object.hasOwn(ACTIVATION_KINDS,kind)||!Number.isInteger(days)||(kind!=='printable-exam'&&(days<1||days>365))||!Number.isFinite(expiresAt)||expiresAt<=Date.now()){showNotice('Choose an activation type, 1–365 access days and a future expiry.','Activation codes');return;}
 state.codeBusy=true;state.codeRequestUid=state.nativeUid;render();
 if(typeof NativeBridge.createActivationCodeForProduct==='function')NativeBridge.createActivationCodeForProduct(kind,days,expiresAt);
 else if(kind==='pro')NativeBridge.createActivationCode(days,expiresAt);
 else{state.codeBusy=false;showNotice('Update the Android app to create this activation type.','Activation codes');}
}
const operationBeforeCodeManagement=window.esasNative.operation;
window.esasNative.operation=raw=>{const data=JSON.parse(raw);if(state.codeBusy&&state.codeRequestUid===state.nativeUid){state.codeBusy=false;if(!data.error){state.codeCreateOpen=false;state.codeDraft=null;state.codeQuery='';state.codeFilter='ready';state.codePage=0;}}operationBeforeCodeManagement(raw);};
document.addEventListener('input',event=>{
 if(event.target.hasAttribute('data-code-search')){state.codeQuery=event.target.value;state.codePage=0;render();}
 if(event.target.closest('#code-form')){const f=new FormData(event.target.closest('#code-form'));state.codeDraft={...state.codeDraft,kind:String(f.get('kind')||'pro'),days:f.get('days')||state.codeDraft?.days||30,expires:String(f.get('expires')||'')};}
});
document.addEventListener('change',event=>{if(event.target.matches('#code-form [name="kind"]')){state.codeDraft={...state.codeDraft,kind:event.target.value};render();}});
document.addEventListener('click',async event=>{
 const el=event.target.closest('[data-code-create],[data-code-create-cancel],[data-code-filter],[data-code-page],[data-code-copy]');if(!el||!ownerEligible())return;
 if(el.hasAttribute('data-code-create')){state.codeCreateOpen=true;render();document.querySelector('#code-form select')?.focus();return;}
 if(el.hasAttribute('data-code-create-cancel')){state.codeCreateOpen=false;render();document.querySelector('[data-code-create]')?.focus();return;}
 if(el.hasAttribute('data-code-filter')){state.codeFilter=el.dataset.codeFilter;state.codePage=0;render();return;}
 if(el.hasAttribute('data-code-page')){state.codePage=Number(el.dataset.codePage);render();return;}
 let copied=false;try{await navigator.clipboard.writeText(el.dataset.codeCopy);copied=true;}catch{
  const input=document.createElement('textarea');input.value=el.dataset.codeCopy;input.style.position='fixed';input.style.opacity='0';document.body.appendChild(input);input.select();copied=document.execCommand('copy');input.remove();
 }
 state.codeCopyStatus=copied?'Activation code copied.':'Copy unavailable. Select the code text to copy it.';render();
});

// The glossary has its own transient filters; no study records or question keys are changed.
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-terms-subject],[data-terms-clear]');if(!el)return;
 event.preventDefault();
 if(el.hasAttribute('data-terms-subject'))state.terminologySubject=el.dataset.termsSubject;
 state.terminologyQuery='';window.scrollTo(0,0);render();
});
document.addEventListener('submit',event=>{
 if(event.target.id!=='terminology-search-form')return;
 event.preventDefault();state.terminologyQuery=String(new FormData(event.target).get('query')||'').trim().slice(0,200);render();
});

document.addEventListener('click',event=>{const button=event.target.closest('[data-formula-toggle],[data-formula-close]');if(!button||state.page!=='active-quiz'||!formulaReveal)return;formulaReveal.open=button.hasAttribute('data-formula-close')?false:!formulaReveal.open;render();document.querySelector('[data-formula-toggle]')?.focus({preventScroll:true});});

function ownerInventoryPage(){if(!ownerPreview())return accountProfile();const opts=state.ownerInventory||{};return `${title(opts.mode==='sources'?'Sources':opts.mode==='review'?'Awaiting review':'Questions','OWNER INVENTORY','admin')}${ownerInventoryView(spaceBank(),spaceSources(),opts)}`;}
function ownerQuestionPage(){if(!ownerPreview())return accountProfile();const q=questionBank.find(q=>q.id===state.ownerQuestionId);return `${title('Question details','OWNER INVENTORY','owner-inventory')}${ownerQuestionView(q,sourceRegistry.find(s=>s.id===q?.sourceId)?.title,q?questionMediaHtml(q):'')}`;}
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-owner-inventory],[data-owner-source],[data-owner-question],[data-owner-inventory-page]');if(!button||!ownerPreview())return;
 if(button.hasAttribute('data-owner-inventory')){state.ownerInventory={mode:button.dataset.ownerInventory,query:'',sourceId:'',page:0};go('owner-inventory');}
 else if(button.hasAttribute('data-owner-source')){state.ownerInventory={mode:'questions',query:'',sourceId:button.dataset.ownerSource,page:0};go('owner-inventory');}
 else if(button.hasAttribute('data-owner-question')){state.ownerQuestionId=button.dataset.ownerQuestion;go('owner-question');}
 else{state.ownerInventory={...state.ownerInventory,page:Number(button.dataset.ownerInventoryPage)};render();window.scrollTo(0,0);}
});
document.addEventListener('submit',event=>{if(event.target.id!=='owner-inventory-search')return;event.preventDefault();if(!ownerPreview())return;const data=new FormData(event.target);state.ownerInventory={...state.ownerInventory,query:String(data.get('query')||''),sourceId:String(data.get('sourceId')||''),page:0};render();});

// Account callbacks can arrive while IndexedDB is opening. Apply access and
// profile updates only after the associated study record is ready.
const applyStudyAuth=window.esasNative.auth;
window.esasNative.auth=result=>{
  const auth=JSON.parse(result);
  if(auth.error){pendingPortrait=null;return applyStudyAuth(result);}
  if(auth.uid&&pendingPortrait){
    if(auth.email?.trim().toLowerCase()===pendingPortrait.email)put(avatarKey(auth.uid),pendingPortrait.id);
    pendingPortrait=null;
  }
  if(studyAuthLoad&&studyAuthLoad.uid===auth.uid){studyAuthLoad.result=result;return studyAuthLoad.done;}
  const ready=studyStore.prepare(auth.uid);
  studyAuthLoad=null;
  if(!ready)return applyStudyAuth(result);
  if(state.nativeUid)flushEditorDrafts();
  const load={uid:auth.uid,result,callbacks:[]};
  studyAuthLoad=load;
  render();
  load.done=ready.then(()=>{
    if(studyAuthLoad!==load)return;
    studyAuthLoad=null;
    applyStudyAuth(load.result);
    for(const callback of load.callbacks)callback();
  });
  return load.done;
};
for(const name of ['entitlement','profileDetails','accountStatus','messages','activationCodes','users','payments','contentManager','submissions','publishedQuestions']){
  const apply=window.esasNative[name];
  window.esasNative[name]=result=>{
    if(studyAuthLoad)studyAuthLoad.callbacks.push(()=>apply(result));
    else apply(result);
  };
}
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-print-even],[data-print-list],[data-print-size],[data-print-back]');
 if(!button)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(button.hasAttribute('data-print-back')){document.querySelector('#print-questions')?.scrollIntoView({block:'start'});return;}
 if(button.dataset.printSize){
  const input=button.form.elements.count;
  input.value=button.dataset.printSize;
  input.dispatchEvent(new Event('change',{bubbles:true}));return;
 }
 if(button.hasAttribute('data-print-even')){
  refreshExamMix(button.form,true);stashExamDraft();return;
 }
 const workspace=examWorkspace();
 workspace.listAll=button.dataset.printList==='all';
 workspace.creatingFolder=false;render();
},true);
document.addEventListener('input',event=>{
 const input=event.target;
 if(!input.hasAttribute('data-print-search'))return;
 const caret=input.selectionStart;
 examWorkspace().search=input.value;
 render();
 const next=document.querySelector('[data-print-search]');
 next?.focus({preventScroll:true});next?.setSelectionRange(caret,caret);
});
document.addEventListener('change',event=>{
 if(event.target.hasAttribute('data-print-sort')){examWorkspace().sort=event.target.value;render();}
});
document.addEventListener('submit',event=>{
 const form=event.target,id=form.dataset?.printEdit;
 if(!id)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(!premiumAccess()&&!state.printableExamUnlocked){promptSubscription();return;}
 try{
  const exam=savedExams().find(x=>x.id===id);
  if(!exam)throw Error('This set is no longer available.');
  const data=new FormData(form),edited=editExamDetails(exam,data.get('title'),data.get('folder'));
  storeExams(accountExams().map(row=>row.id===id&&recordSpace(row)===state.studySpace?edited:row),()=>{
   const workspace=examWorkspace();
   workspace.path=edited.folderPath;workspace.search='';render();
  },id);
 }catch(error){showNotice(error.message,'Saved exams');}
},true);
