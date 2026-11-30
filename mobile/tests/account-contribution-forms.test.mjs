import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hookHarness } from './helpers/hook-harness.mjs';
import { elements,loadNativeModule } from './helpers/native-module.mjs';
import { createTranslator } from '../src/localization/translation.ts';
import * as formatting from '../src/localization/formatting.ts';
import * as drafts from '../src/features/contributions/contribution-drafts.ts';
import * as extraDrafts from '../src/features/contributions/extra-form-drafts.ts';
import * as extras from '../src/features/contributions/venue-extras-state.ts';
import * as copy from '../src/localization/venue-copy.ts';
import * as fixtureCatalog from '../src/fixtures/contribution-catalog.ts';
import { createContributionBatch } from '../src/features/contributions/contribution-batch-store.ts';
import { drink } from './helpers/catalog-fixtures.mjs';

const theme=loadNativeModule('src/constants/theme.ts');
const formStyles=loadNativeModule('src/features/contributions/inline-form-styles.ts',{'@/constants/theme':theme});
const translation={t:createTranslator('en'),format:formatting.createLocaleFormatters('en')};
function setup(kind,extraProps={},batchStore=null){
  const harness=hookHarness();let closed=0;
  const names={crowd:['crowd-report-form','CrowdReportForm'],bathroom:['bathroom-review-form','BathroomReviewForm'],price:['drink-price-row','DrinkPriceRow'],language:['spoken-languages-form','SpokenLanguagesForm'],safety:['safety-information-form','SafetyInformationForm']};
  const [file,name]=names[kind];
  const batching=loadNativeModule('src/features/contributions/contribution-batch.tsx', {
    react:{...harness.react,createContext:()=>({Provider:'Provider'}),useContext:()=>batchStore?{store:batchStore,saving:batchStore.getSnapshot().saving}:null},
    '@/components/primary-button':{PrimaryButton:'PrimaryButton'},
    '@/localization/language-provider':{useTranslation:()=>translation},'./inline-form-styles':formStyles,
    './contribution-batch-store':{createContributionBatch},
  });
  const module=loadNativeModule(`src/features/contributions/${file}.tsx`,{
    './contribution-batch':batching,
    react:harness.react,'@/components/primary-button':{PrimaryButton:'PrimaryButton'},'@/constants/theme':theme,
    '@/features/ratings/star-selector':{StarSelector:'StarSelector'},'@/fixtures/contribution-catalog':fixtureCatalog,
    '@/localization/language-provider':{useTranslation:()=>translation},'@/localization/venue-copy':copy,
    './contribution-drafts':drafts,'./extra-form-drafts':extraDrafts,'./venue-extras-state':extras,'./inline-form-styles':formStyles,
  });
  const props={demoNotes:[],languages:[],pending:[],savedReport:null,savedReview:null,prices:[],catalog:[drink],drink,priceCents:null,onCancel:()=>closed++,onSubmit:()=>{},...extraProps};
  function render(){const tree=harness.render(()=>module[name](props));harness.effects();return [...elements(tree)];}
  return{props,render,harness,get closed(){return closed;},button(label){return render().find(node=>node.props.label===label);}};
}
const feedback=()=>({pending:false,saving:false,error:false,saved:false,retry:()=>{}});

test('account private forms use controlled drafts, preserve details on close, and show success only after confirmation',()=>{
  const state=feedback();let submitted,retries=0;
  state.retry=()=>retries++;
  const ui=setup('safety',{feedback:state,draft:{category:'Other',description:'Private synthetic details',date:'2020-01-02'},
    onSubmit:value=>{submitted=value;state.pending=true;state.saving=true;}});
  ui.props.onDraftAction=action=>{ui.props.draft=extraDrafts.incidentDraftReducer(ui.props.draft,action);};
  ui.render().find(node=>node.props.accessibilityLabel==='Private incident description').props.onChangeText('Changed private details');
  ui.button('Close').props.onPress();assert.equal(ui.props.draft.description,'Changed private details');assert.equal(ui.closed,1);
  ui.button('Submit report').props.onPress();assert.equal(submitted.description,'Changed private details');
  assert.ok(ui.render().filter(node=>node.type==='TextInput').every(node=>node.props.editable===false));
  assert.ok(!ui.render().some(node=>node.props.children==='Saved in demo only — pending moderation'));
  assert.ok(!ui.render().some(node=>node.props.children==='Private report saved to your account. Check its review status in Profile.'));
  state.saving=false;state.error=true;assert.ok(ui.render().some(node=>node.props.accessibilityRole==='alert'));
  ui.button('Retry save').props.onPress();assert.equal(retries,1);
  state.pending=false;state.error=false;state.saved=true;ui.props.draft={...extraDrafts.emptyIncidentDraft};
  assert.ok(ui.render().some(node=>node.props.children==='Private report saved to your account. Check its review status in Profile.'));
  assert.ok(!ui.render().some(node=>node.props.children==='DEMO DATA'));ui.harness.unmount();
});

test('guest safety submissions remain synchronous, session-only and reset their local draft',()=>{
  let submitted;
  const ui=setup('safety',{onSubmit:value=>{submitted=value;}});
  ui.render().find(node=>node.props.accessibilityRole==='radio').props.onPress();
  ui.render().find(node=>node.props.accessibilityLabel==='Private incident description').props.onChangeText('Guest synthetic details');
  ui.button('Submit report').props.onPress();assert.equal(submitted.description,'Guest synthetic details');
  assert.equal(ui.render().find(node=>node.props.accessibilityLabel==='Private incident description').props.value,'');
  assert.ok(ui.render().some(node=>node.props.children==='Saved in demo only — pending moderation'));ui.harness.unmount();
});

test('account language drafts retain their selection until confirmation and offer retry without a false demo success',()=>{
  const state=feedback();let code,retries=0;
  state.retry=()=>retries++;
  const ui=setup('language',{feedback:state,onSubmit:value=>{code=value;state.pending=true;state.error=true;}});
  ui.render().filter(node=>node.props.accessibilityRole==='checkbox')[1].props.onPress();
  ui.button('Suggest languages').props.onPress();assert.deepEqual(Array.from(code),['it']);
  assert.ok(ui.render().filter(node=>node.props.accessibilityRole==='checkbox').every(node=>node.props.disabled));
  assert.ok(ui.render().some(node=>node.props.accessibilityRole==='checkbox'&&node.props.accessibilityState.checked));
  assert.ok(!ui.render().some(node=>typeof node.props.children==='string'&&node.props.children.includes('saved')));
  ui.button('Retry save').props.onPress();assert.equal(retries,1);
  state.pending=false;state.error=false;state.saved=true;ui.props.pending=[{id:'saved',language_code:'it'}];
  assert.ok(ui.render().some(node=>node.props.children==='Language suggestions saved to your account.'));
  assert.ok(!ui.render().some(node=>node.props.children==='Currently associated · Demo data'));ui.harness.unmount();
});

test('reopened uncertain language forms restore the request and show approved and pending languages separately',()=>{
  const ui=setup('language',{languages:[{code:'en',name:'English'}],pending:[{id:'pending',language_code:'fr'}],initialCodes:['it','de'],feedback:{...feedback(),pending:true,error:true}});
  const checkboxes=ui.render().filter(node=>node.props.accessibilityRole==='checkbox');assert.equal(checkboxes.length,7);
  assert.equal(checkboxes.filter(node=>node.props.accessibilityState.checked).length,2);
  assert.equal(ui.button('Retry save').props.disabled,false);assert.equal(ui.button('Cancel').props.disabled,true);ui.harness.unmount();
});

test('spoken languages allow multiple selections and toggling a choice off before one submission',()=>{
  let submitted;
  const ui=setup('language',{onSubmit:codes=>{submitted=Array.from(codes);}});
  const choose=label=>ui.render().find(node=>node.props.accessibilityRole==='checkbox'&&node.props.accessibilityLabel===label).props.onPress();
  choose('English');choose('Italian');choose('Turkish');choose('Italian');
  assert.equal(ui.render().filter(node=>node.props.accessibilityRole==='checkbox'&&node.props.accessibilityState.checked).length,2);
  ui.button('Suggest languages').props.onPress();assert.deepEqual(submitted,['en','tr']);
  assert.ok(ui.render().filter(node=>node.props.accessibilityRole==='checkbox').every(node=>!node.props.accessibilityState.checked));
  ui.harness.unmount();
});

test('a confirmed language refresh clears the final-save error without resubmitting saved languages',async()=>{
  const batch=createContributionBatch(),state=feedback();let writes=0;
  const ui=setup('language',{feedback:state,onSubmit:async()=>{writes++;state.pending=true;state.error=true;throw Error('lost response');}},batch);
  ui.render().find(node=>node.props.accessibilityRole==='checkbox').props.onPress();ui.render();
  assert.equal(await batch.submit(),false);assert.equal(writes,1);
  state.pending=false;state.error=false;state.saved=true;ui.props.pending=[{id:'saved',language_code:'en'}];ui.render();
  assert.equal(batch.getSnapshot().invalid,false);assert.equal(await batch.submit(),true);assert.equal(writes,1);
  ui.harness.unmount();
});

test('account crowd reports show success only after server confirmation, disable pending edits and expose retry',()=>{
  let calls=0,retries=0;
  const state=feedback();state.retry=()=>retries++;
  const ui=setup('crowd',{feedback:state,onSubmit:()=>{calls++;state.pending=true;state.saving=true;}});
  ui.render().find(node=>node.props.accessibilityLabel==='3 Moderate').props.onPress();
  ui.button('Submit crowd').props.onPress();assert.equal(calls,1);
  let nodes=ui.render();assert.ok(!nodes.some(node=>node.props.children==='Crowd report saved to your account.'));
  assert.equal(ui.button('Retry save').props.disabled,true);assert.ok(nodes.filter(node=>node.props.accessibilityRole==='radio').every(node=>node.props.disabled));
  state.saving=false;state.error=true;assert.ok(ui.render().some(node=>node.props.accessibilityRole==='alert'));
  ui.button('Retry save').props.onPress();assert.equal(retries,1);
  state.pending=false;state.error=false;state.saved=true;
  assert.ok(ui.render().some(node=>node.props.children==='Crowd report saved to your account.'));
  ui.harness.unmount();
});

test('bathroom reviews prefill all saved fields, keep null unknowns unselected, and cancel without a write',()=>{
  let writes=0;
  const ui=setup('bathroom',{savedReview:{cleanliness:4,accessibility:null,wait_time:5},feedback:feedback(),onSubmit:()=>writes++});
  const stars=ui.render().filter(node=>node.type==='StarSelector');
  assert.deepEqual(stars.map(node=>node.props.value),[4,null,5]);assert.equal(ui.button('Submit ratings').props.disabled,true);
  stars[1].props.onChange(3);assert.equal(ui.button('Submit ratings').props.disabled,false);
  ui.button('Cancel').props.onPress();assert.equal(writes,0);assert.equal(ui.closed,1);
  assert.deepEqual(ui.render().filter(node=>node.type==='StarSelector').map(node=>node.props.value),[4,null,5]);ui.harness.unmount();
});

test('bathroom failures keep draft scores, disable uncertain edits and show no false success',()=>{
  const state=feedback();let submitted;
  const ui=setup('bathroom',{savedReview:{cleanliness:2,accessibility:3,wait_time:4},feedback:state,onSubmit:value=>{submitted=value;state.pending=true;state.error=true;}});
  ui.render().filter(node=>node.type==='StarSelector')[0].props.onChange(5);ui.button('Submit ratings').props.onPress();
  assert.deepEqual({...submitted},{cleanliness:5,accessibility:3,wait_time:4});
  const nodes=ui.render();assert.ok(nodes.filter(node=>node.type==='StarSelector').every(node=>node.props.disabled));
  assert.equal(nodes.find(node=>node.type==='StarSelector').props.value,5);assert.ok(!nodes.some(node=>node.props.children==='Bathroom ratings saved to your account.'));ui.harness.unmount();
});

test('price submission uses database drink IDs and serving sizes with exact comma-decimal cents and current-price prefill',()=>{
  let submitted;
  const larger={...drink,id:'10000000-0000-4000-8000-000000000500',serving_ml:500};
  const ui=setup('price',{priceCents:600,feedback:feedback(),onSubmit:(...args)=>{submitted=args;}});
  let input=ui.render().find(node=>node.type==='TextInput');
  assert.ok(input.props.accessibilityLabel.includes('330'));assert.equal(input.props.value,'6.00');
  input.props.onChangeText('6,50');ui.button('Submit price').props.onPress();
  assert.deepEqual(submitted,[drink.id,650]);assert.ok(!ui.render().some(node=>typeof node.props.children==='string'&&node.props.children.includes('saved for this demo session')));
  const other=setup('price',{drink:larger});input=other.render().find(node=>node.type==='TextInput');
  assert.ok(input.props.accessibilityLabel.includes('500'));assert.equal(input.props.value,'');
  other.harness.unmount();ui.harness.unmount();
});

test('failed price saves preserve the original draft, and reopening restores the pending database selection without fictional fallback',()=>{
  const state={...feedback(),pending:true,error:true};
  const ui=setup('price',{feedback:state,initialPrice:675});
  const nodes=ui.render();
  const input=nodes.find(node=>node.type==='TextInput');assert.equal(input.props.value,'6.75');assert.equal(input.props.editable,false);assert.equal(ui.button('Retry save').props.disabled,false);
  assert.ok(!nodes.some(node=>typeof node.props.children==='string'&&node.props.children.includes('saved to your account.')));ui.harness.unmount();
});

test('an empty database drink catalog stays empty and cannot submit a fixture price',()=>{
  const module=loadNativeModule('src/features/contributions/drink-price-form.tsx',{
    '@/fixtures/contribution-catalog':fixtureCatalog,'@/localization/language-provider':{useTranslation:()=>translation},
    './drink-price-row':{DrinkPriceRow:'DrinkPriceRow'},'./inline-form-styles':formStyles,'./venue-extras-state':extras,
  });
  const nodes=[...elements(module.DrinkPriceForm({catalog:[],prices:[],feedbackByDrink:{},onSubmit:()=>assert.fail('Empty catalog'),onCancel:()=>{}}))];
  assert.equal(nodes.filter(node=>node.type==='DrinkPriceRow').length,0);
  assert.ok(nodes.some(node=>node.props.children==='No drinks are available in the catalog yet.'));
});

test('the price form renders an independent row per exact catalog serving with its own prefill and retry state',()=>{
  const larger={...drink,id:'10000000-0000-4000-8000-000000000500',serving_ml:500};
  const state=feedback();
  const module=loadNativeModule('src/features/contributions/drink-price-form.tsx',{
    '@/fixtures/contribution-catalog':fixtureCatalog,'@/localization/language-provider':{useTranslation:()=>translation},
    './drink-price-row':{DrinkPriceRow:'DrinkPriceRow'},'./inline-form-styles':formStyles,'./venue-extras-state':extras,
  });
  const props={catalog:[drink,larger],prices:[{id:drink.id,priceCents:600}],feedbackByDrink:{[larger.id]:state},
    initialPrices:{[larger.id]:850},onSubmit:()=>{},onCancel:()=>{}};
  const rows=[...elements(module.DrinkPriceForm(props))].filter(node=>node.type==='DrinkPriceRow');
  assert.equal(rows.length,2);assert.notEqual(rows[0].key,rows[1].key);
  assert.equal(rows[0].props.drink,drink);assert.equal(rows[0].props.priceCents,600);assert.equal(rows[0].props.feedback,undefined);
  assert.equal(rows[1].props.drink,larger);assert.equal(rows[1].props.priceCents,null);
  assert.equal(rows[1].props.feedback,state);assert.equal(rows[1].props.initialPrice,850);
});

test('different drinks retain their edited prices and save together while unchanged drinks create no observations',async()=>{
  const batch=createContributionBatch(),writes=[];
  const second={...drink,id:'10000000-0000-4000-8000-000000000500',serving_ml:500};
  const third={...drink,id:'10000000-0000-4000-8000-000000000700',name:'Other drink'};
  const submit=(id,cents)=>{writes.push([id,cents]);};
  const first=setup('price',{priceCents:600,onSubmit:submit},batch);
  const other=setup('price',{drink:second,onSubmit:submit},batch);
  const untouched=setup('price',{drink:third,priceCents:900,onSubmit:submit},batch);
  first.render().find(node=>node.type==='TextInput').props.onChangeText('6,50');first.render();
  other.render().find(node=>node.type==='TextInput').props.onChangeText('bad');other.render();untouched.render();
  assert.equal(await batch.submit(),false);assert.deepEqual(writes,[]);
  other.render().find(node=>node.type==='TextInput').props.onChangeText('8.75');other.render();
  assert.equal(first.render().find(node=>node.type==='TextInput').props.value,'6,50');
  assert.equal(other.render().find(node=>node.type==='TextInput').props.value,'8.75');
  assert.ok(!first.render().some(node=>node.type==='PrimaryButton'));
  assert.deepEqual(writes,[]);assert.equal(await batch.submit(),true);
  assert.deepEqual(writes,[[drink.id,650],[second.id,875]]);
  assert.equal(await batch.submit(),true);assert.equal(writes.length,2);
  for(const ui of [first,other,untouched])ui.harness.unmount();
});

test('retrying the final save retries only the failed drink and keeps all other confirmed prices',async()=>{
  const batch=createContributionBatch(),writes=[],firstState=feedback(),secondState=feedback();
  const second={...drink,id:'10000000-0000-4000-8000-000000000500',name:'Second drink'};
  const first=setup('price',{feedback:firstState,onSubmit:(id,cents)=>{writes.push([id,cents]);firstState.saved=true;}},batch);
  const other=setup('price',{drink:second,feedback:secondState,onSubmit:async(id,cents)=>{
    writes.push([id,cents]);secondState.pending=true;secondState.error=true;throw Error('offline');
  }},batch);
  secondState.retry=async()=>{writes.push([second.id,875]);secondState.pending=false;secondState.error=false;secondState.saved=true;};
  first.render().find(node=>node.type==='TextInput').props.onChangeText('6.50');first.render();
  other.render().find(node=>node.type==='TextInput').props.onChangeText('8.75');other.render();
  assert.equal(await batch.submit(),false);first.render();other.render();
  assert.equal(other.render().find(node=>node.type==='TextInput').props.value,'8.75');
  assert.equal(other.render().find(node=>node.type==='TextInput').props.editable,false);
  assert.equal(await batch.submit(),true);
  assert.deepEqual(writes,[[drink.id,650],[second.id,875],[second.id,875]]);
  first.harness.unmount();other.harness.unmount();
});

test('a price confirmed by history refresh after a lost response is not appended again by final save',async()=>{
  const batch=createContributionBatch(),state=feedback();let writes=0;
  const ui=setup('price',{feedback:state,onSubmit:async()=>{writes++;state.pending=true;state.error=true;throw Error('lost response');}},batch);
  ui.render().find(node=>node.type==='TextInput').props.onChangeText('6.50');ui.render();
  assert.equal(await batch.submit(),false);assert.equal(writes,1);
  state.pending=false;state.error=false;state.saved=true;ui.render();
  assert.equal(await batch.submit(),true);assert.equal(writes,1);ui.harness.unmount();
});

test('a saved drink price can be changed back to its original value while another contribution is pending',async()=>{
  const batch=createContributionBatch(),writes=[];
  const ui=setup('price',{priceCents:600,onSubmit:(_id,cents)=>{writes.push(cents);}},batch);
  batch.register('other',{fingerprint:'pending',dirty:true,valid:true,save:async()=>{throw Error('offline');}});
  ui.render().find(node=>node.type==='TextInput').props.onChangeText('6.50');ui.render();
  assert.equal(await batch.submit(),false);
  ui.render().find(node=>node.type==='TextInput').props.onChangeText('6.00');ui.render();
  await batch.submit();assert.deepEqual(writes,[650,600]);ui.harness.unmount();
});

test('guest forms retain synchronous session-only success behavior',()=>{
  let saved;
  const ui=setup('crowd',{onSubmit:value=>saved=value});ui.render().find(node=>node.props.accessibilityLabel==='3 Moderate').props.onPress();ui.button('Submit crowd').props.onPress();
  assert.equal(saved,3);assert.ok(ui.render().some(node=>node.props.children==='Crowd report saved for this session.'));ui.harness.unmount();
});

test('batched sections have no local submit buttons and write only through the final save',async()=>{
  const batch=createContributionBatch();const writes=[];
  const crowd=setup('crowd',{onSubmit:level=>{writes.push(['crowd',level]);}},batch);
  const bathroom=setup('bathroom',{onSubmit:scores=>{writes.push(['bathroom',{...scores}]);}},batch);
  crowd.render().find(node=>node.props.accessibilityLabel==='3 Moderate').props.onPress();crowd.render();
  bathroom.render().filter(node=>node.type==='StarSelector')[0].props.onChange(4);bathroom.render();
  assert.ok(!crowd.render().some(node=>node.type==='PrimaryButton'));
  assert.ok(!bathroom.render().some(node=>node.type==='PrimaryButton'));
  assert.equal(await batch.submit(),false);assert.deepEqual(writes,[]);
  bathroom.render().filter(node=>node.type==='StarSelector')[1].props.onChange(3);bathroom.render();
  bathroom.render().filter(node=>node.type==='StarSelector')[2].props.onChange(5);bathroom.render();
  assert.equal(await batch.submit(),true);
  assert.deepEqual(writes,[['crowd',3],['bathroom',{cleanliness:4,accessibility:3,wait_time:5}]]);
  crowd.harness.unmount();bathroom.harness.unmount();
});

test('a reopened unconfirmed account draft uses the same request retry in a batch',async()=>{
  const batch=createContributionBatch();let retries=0;
  const ui=setup('price',{initialPrice:675,
    feedback:{pending:true,saving:false,error:true,saved:false,retry:async()=>{retries++;}},onSubmit:()=>assert.fail('Must retry the original request')},batch);
  ui.render();assert.equal(batch.getSnapshot().pending,1);assert.equal(await batch.submit(),true);assert.equal(retries,1);
  ui.harness.unmount();
});

test('price, language and private report drafts share the final save without section buttons',async()=>{
  const batch=createContributionBatch();const writes=[];
  const price=setup('price',{onSubmit:(id,cents)=>{writes.push(['price',id,cents]);}},batch);
  const language=setup('language',{onSubmit:code=>{writes.push(['language',code]);}},batch);
  const safety=setup('safety',{onSubmit:input=>{writes.push(['safety',input.description]);}},batch);
  price.render().find(node=>node.type==='TextInput').props.onChangeText('6,50');price.render();
  language.render().find(node=>node.props.accessibilityRole==='checkbox').props.onPress();language.render();
  safety.render().find(node=>node.props.accessibilityRole==='radio').props.onPress();safety.render();
  assert.equal(await batch.submit(),false);assert.deepEqual(writes,[]);
  safety.render().find(node=>node.props.accessibilityLabel==='Private incident description').props.onChangeText('Private draft');safety.render();
  for(const ui of [price,language,safety])assert.ok(!ui.render().some(node=>node.type==='PrimaryButton'));
  assert.deepEqual(writes,[]);assert.equal(await batch.submit(),true);
  assert.deepEqual(JSON.parse(JSON.stringify(writes)),[['price',drink.id,650],['language',['en']],['safety','Private draft']]);
  price.harness.unmount();language.harness.unmount();safety.harness.unmount();
});

test('edits back to an original value are still saved after another section fails',async()=>{
  const batch=createContributionBatch();const levels=[];
  const crowd=setup('crowd',{savedReport:{level:2,created_at:'2026-01-01T00:00:00Z'},onSubmit:level=>{levels.push(level);}},batch);
  batch.register('other',{fingerprint:'pending',dirty:true,valid:true,save:async()=>{throw Error('offline');}});
  crowd.render().find(node=>node.props.accessibilityLabel==='3 Moderate').props.onPress();crowd.render();
  assert.equal(await batch.submit(),false);assert.deepEqual(levels,[3]);
  crowd.render().find(node=>node.props.accessibilityLabel==='2 Quiet').props.onPress();crowd.render();
  await batch.submit();assert.deepEqual(levels,[3,2]);crowd.harness.unmount();
});
