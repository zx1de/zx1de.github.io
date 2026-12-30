import * as THREE from '../vendor/three.module.min.js';
import { signTexture } from './world.js';
import { buildPerson } from './pedestrians.js';
import { stats } from './stats.js';

const coarse = window.matchMedia('(pointer: coarse)').matches;
const lam = (c) => new THREE.MeshLambertMaterial({ color: c });

// Mission "Do Parchiyan" locations in Peepal Gali
const MEHER = { x: 9.3, z: 6.05 };      // outside Meher Printers
const RECEIPT = { x: -11.0, z: 11.05 }; // on the garage workbench
const YARD = { x: 18.6, z: 5.95 };      // railway yard freight register (east footpath)

const STEPS = [
  { hi: 'मेहर से बात करो — मेहर प्रिंटर्स', en: 'Talk to Meher at the print shop' },
  { hi: 'गैराज से डुप्लिकेट पर्ची उठाओ', en: 'Recover the duplicate receipt from the garage' },
  { hi: 'रेलवे यार्ड में रजिस्टर से पर्ची मिलाओ', en: 'Match it at the railway yard register' },
  { hi: 'फ़ैसला लो — संघ या पुराना दोस्त', en: 'Decide: tell the union or give the old friend a chance' },
];

// ring marker position (rx, ry, rz) and distance target (px, pz) for steps 0..2
const TARGETS = [
  { rx: 9.3, ry: 0.18, rz: 5.45, px: MEHER.x, pz: MEHER.z },
  { rx: -11.0, ry: 0.18, rz: 10.2, px: RECEIPT.x, pz: RECEIPT.z },
  { rx: 18.6, ry: 0.18, rz: 5.1, px: YARD.x, pz: YARD.z },
];

const MEHER_LOOK = {
  skin: '#a47452', shirt: '#2f7a6d', lower: '#e2d6b8', hair: '#1a1310',
  lowerType: 'pants', longKurta: true, bun: true, dupatta: '#d9a53a', scale: 0.96,
};

const MEHER_CARDS = [
  { sp: 'मेहर · MEHER', hi: 'अरे अर्जुन! इतने दिनों बाद? तेरी गैराज की चाबी तो यूनियन वाले ले गए थे।', en: 'Arjun! After so long? The union men took your garage keys.' },
  { sp: 'मेहर · MEHER', hi: 'कल मेरे प्रेस पर दो टोइंग पर्चियाँ छपी थीं — दोनों पर तेरे गैराज की मोहर, एक ही तारीख, मगर दो अलग जगहें।', en: 'Yesterday two towing receipts were printed here — both stamped with your garage seal, same date, but two different places.' },
  { sp: 'मेहर · MEHER', hi: 'एक प्रति तेरे गैराज की बेंच पर रखी है। उसे ले आ, फिर रेलवे यार्ड के रजिस्टर से मिला लेना।', en: 'One copy is on your garage bench. Fetch it, then match it with the railway yard register.' },
];

const PICKUP_CARD = [
  { sp: 'अर्जुन · ARJUN', hi: 'दो परचियाँ… एक ही मोहर, एक ही तारीख। अब रेलवे यार्ड का रजिस्टर देखना होगा।', en: 'Two receipts… same seal, same date. Time to check the railway yard register.' },
];

const MATCH_CARDS = [
  { sp: 'रेलवे रजिस्टर · YARD REGISTER', hi: 'पर्ची नंबर 4471 — खाली मालगाड़ी की स्लिप, रद्द की गई। मगर मोहर अर्जुन ऑटो वर्क्स की है।', en: 'Receipt no. 4471 — an empty freight slip, cancelled. Yet the stamp is Arjun Auto Works.' },
  { sp: 'अर्जुन · ARJUN', hi: 'यानी टोइंग का पैसा किसी और ने भुनाया… और नाम आया मेरे गैराज का।', en: 'So someone else cashed the towing money… and my garage took the blame.' },
  {
    sp: 'फ़ैसला · DECISION',
    hi: 'अब क्या करोगे, अर्जुन?',
    en: 'What now, Arjun?',
    choices: [
      { hi: 'संघ को अभी बताओ', en: 'Tell the union now' },
      { hi: 'पुराने दोस्त को मौका दो', en: 'Give the old friend a chance' },
    ],
  },
];

const REWARD = 1000;
const CLUE_HI = [
  'अगला सुराग़: यूनियन ऑफिस, होटल सूर्या के पीछे — गुरुवार शाम।',
  'अगला सुराग़: पुराने दोस्त की चिठ्ठी — मेहर प्रेस के पीछे का गलियारा, रात 9 बजे।',
];
const CLUE_EN = [
  'Next clue: Union office, behind Hotel Surya — Thursday evening.',
  "Next clue: Old friend's note — back lane of Meher Press, 9 pm.",
];

// ---------- follow-up mission: Union Office ----------
const UNION = { x: 15.2, z: -6.08, rx: 15.2, ry: 0.18, rz: -5.4 };  // north-east footpath, Hotel Surya block
const NOTE_SPOT = { x: 5.02, z: 15.45, rx: 5.02, ry: 0.045, rz: 15.45 }; // back lane beside Meher Press

const STEPS2A = [
  { hi: 'यूनियन ऑफिस पहुँचो — होटल सूर्या के पीछे', en: 'Reach the union office behind Hotel Surya' },
  { hi: 'भाटिया को पर्ची सौंपो', en: 'Hand the receipt to Bhatia at the union office' },
];
const STEPS2B = [
  { hi: 'मेहर प्रेस के पीछे की गली पहुँचो', en: 'Reach the back lane beside Meher Press' },
  { hi: 'पुराने दोस्त की चिठ्ठी उठाओ', en: "Collect the old friend's note" },
];

const BHATIA_LOOK = {
  skin: '#9c6b4a', shirt: '#d8d2c4', lower: '#5c5148', hair: '#221a14',
  lowerType: 'pants', moustache: true, scale: 1.0,
};

const UNION_CARDS = [
  { sp: 'भाटिया · BHATIA (UNION)', hi: 'पर्ची मिल गई? दिखाओ… नंबर 4471, रद्द स्लिप। यूनियन का पैसा किसी ने खा लिया, अर्जुन।', en: 'Got the receipt? Show me… no. 4471, a cancelled slip. Someone ate the union money, Arjun.' },
  { sp: 'भाटिया · BHATIA (UNION)', hi: 'तुमने सही किया कि सीधे हमारे पास आए। अब यह पर्ची हमारे पास रहेगी।', en: 'You did right coming straight to us. This receipt stays with us now.' },
];

const NOTE_CARDS = [
  { sp: 'चिट्ठी · THE NOTE', hi: 'अर्जुन, मैंने पैसे की तंगी में गलती की। टोइंग की असली रसीद मेरे पास है — रात 9 बजे, मेहर प्रेस के पीछे मिलना। — तेरा पुराना दोस्त', en: 'Arjun, I made a mistake out of money trouble. I have the real towing slip — meet me at 9 pm behind Meher Press. — Your old friend' },
  { sp: 'अर्जुन · ARJUN', hi: 'तो उसने सच छिपाया नहीं… बस मौका माँगा। यह कागज़ अभी संभाल लेता हूँ।', en: "So he didn't hide the truth… he just asked for time. I'll keep this paper safe." },
];

const REWARD2 = 600;
const CLUE2A_HI = 'अगला काम: कल रात 9 बजे, गोदाम गली — लाल ट्रक नंबर 12 के पास पहुँचना।';
const CLUE2A_EN = 'Next job: tomorrow 9 pm, warehouse lane — reach near red truck no. 12.';
const CLUE2B_HI = 'अगला काम: कल सुबह, रेलवे यार्ड फ्रेट डेस्क — पर्ची 4471 का बंडल लेना।';
const CLUE2B_EN = 'Next job: tomorrow morning, railway yard freight desk — collect the bundle for receipt 4471.';

// ---------- next mission: Warehouse Lane ----------
const WAREHOUSE = { x: 17.4, z: -3.86 };   // parked red truck on the east loading bay
const CONTACT = { x: 15.05, z: -3.48 };    // Irfan, warehouse contact beside the cab
const WAREHOUSE_RING = { rx: 15.05, ry: 0.18, rz: -4.9 };

const STEPS3 = [
  { hi: 'वेयरहाउस लेन पहुँचो — लाल ट्रक नंबर 12 के पास', en: 'Reach Warehouse Lane by red delivery truck no. 12' },
  { hi: 'संपर्क से बात करो, बंडल पर्ची 4471 से मिलाओ', en: 'Talk to the contact and recover the bundle, cross-checked against receipt 4471' },
];

const IRFAN_LOOK = {
  skin: '#8f6244', shirt: '#7a5a2e', lower: '#3f4147', hair: '#1b1511',
  lowerType: 'pants', moustache: true, scale: 1.02,
};

const WAREHOUSE_TALK_A = [
  { sp: 'इरफ़ान · IRFAN (WAREHOUSE)', hi: 'यूनियन ने भेजा है? रात 9 बजे, लाल ट्रक नंबर 12 — खबर सही थी। बंडल तैयार है।', en: 'Sent by the union? 9 pm, red truck no. 12 — the tip was right. The bundle is ready.' },
  { sp: 'बंडल · BUNDLE', hi: 'बंडल पर मुहर: पर्ची 4471, ट्रक 12, खाली स्लिप। कागज़ मिल गए — हिसाब सही है।', en: 'Seal on the bundle: receipt 4471, truck 12, empty slip. The papers match — the account is right.' },
  { sp: 'अर्जुन · ARJUN', hi: 'यही बंडल यूनियन के गोदाम से गायब हुआ था। अब इसे सही जगह पहुँचाना होगा।', en: 'This is the bundle that vanished from the union warehouse. Now it has to reach the right hands.' },
];
const WAREHOUSE_TALK_B = [
  { sp: 'इरफ़ान · IRFAN (WAREHOUSE)', hi: 'चिट्ठी पढ़कर आए हो? रेलवे यार्ड ने पर्ची 4471 का बंडल यहीं भेजा था।', en: 'Came after reading the note? The railway yard sent bundle 4471 here.' },
  { sp: 'बंडल · BUNDLE', hi: 'बंडल पर मुहर: पर्ची 4471, ट्रक 12, खाली स्लिप। कागज़ मिल गए — हिसाब सही है।', en: 'Seal on the bundle: receipt 4471, truck 12, empty slip. The papers match — the account is right.' },
  { sp: 'अर्जुन · ARJUN', hi: 'यही बंडल यूनियन के गोदाम से गायब हुआ था। अब इसे सही जगह पहुँचाना होगा।', en: 'This is the bundle that vanished from the union warehouse. Now it has to reach the right hands.' },
];

const REWARD3 = 800;
const CLUE3_HI = 'अगला काम: कल शाम, साई अपार्टमेंट्स के पीछे — पर्ची 4471 का असली मालिक मिलेगा।';
const CLUE3_EN = 'Next job: tomorrow evening, behind Sai Apartments — meet the real owner of receipt 4471.';

// ---------- next mission: Sai Apartments ----------
const SAI = { x: 14.6, z: 6.08 };          // Rustam, waiting on the south-east footpath by Sai Apartments
const SAI_RING = { rx: 14.6, ry: 0.18, rz: 5.4 };

const STEPS4 = [
  { hi: 'साई अपार्टमेंट्स के पास पहुँचो — दक्षिण-पूर्वी फुटपाथ', en: 'Reach the spot beside Sai Apartments on the south-east footpath' },
  { hi: 'पर्ची 4471 असली मालिक रुस्तम को सौंपो', en: 'Hand receipt 4471 to its real owner, Rustam' },
];

const RUSTAM_LOOK = {
  skin: '#93613f', shirt: '#4a5a78', lower: '#3a3c42', hair: '#1c1712',
  lowerType: 'pants', moustache: true, scale: 1.0,
};

const SAI_CARDS = [
  { sp: 'रुस्तम · RUSTAM (TRUCK OWNER)', hi: 'तुम अर्जुन हो? यूनियन ने कहा था तुम पर्ची लाओगे। ट्रक 12 मेरा है — पर्ची 4471 मेरे ही नाम की है।', en: 'You are Arjun? The union said you would bring the receipt. Truck 12 is mine — receipt 4471 is in my name.' },
  { sp: 'अर्जुन · ARJUN', hi: 'यह रही पर्ची 4471। अब मेरे गैराज पर लगा आरोप भी साफ़ होना चाहिए।', en: 'Here is receipt 4471. The blame on my garage has to be cleared now.' },
  { sp: 'रुस्तम · RUSTAM (TRUCK OWNER)', hi: 'तुम्हारा गैराज साफ़ है, अर्जुन। जिसने टोइंग का पैसा खाया, उसका पता मेरे पास है।', en: 'Your garage is clear, Arjun. I know where the one who ate the towing money sits.' },
];

const REWARD4 = 700;
const CLUE4_HI = 'अगला काम: कल दोपहर, नयापुर बैंक के पीछे — गोदाम के पुराने मुनीम से मिलना।';
const CLUE4_EN = 'Next job: tomorrow noon, behind Nayapur Bank — meet the old warehouse accountant.';

// ---------- next mission: Nayapur Bank ----------
const BANK = { x: -6.6, z: -6.08 };         // Shukla, the old warehouse accountant, on the north footpath
const BANK_RING = { rx: -6.6, ry: 0.18, rz: -5.35 };

const STEPS5 = [
  { hi: 'नयापुर बैंक के पास पहुँचो — उत्तर फुटपाथ', en: 'Reach the spot near Nayapur Bank on the north footpath' },
  { hi: 'पुराने मुनीम शुक्ला से बात करो', en: 'Talk to Shukla, the old warehouse accountant' },
];

const SHUKLA_LOOK = {
  skin: '#9a6c4c', shirt: '#d9ceb4', lower: '#d9ceb4', hair: '#c9c3b8',
  lowerType: 'pants', longKurta: true, moustache: true, scale: 0.97,
};

const BANK_CARDS = [
  { sp: 'मुनीम शुक्ला · SHUKLA (OLD ACCOUNTANT)', hi: 'तुम रुस्तम की तरफ़ से आए हो? बैंक का पुराना हिसाब देखते-देखते मैंने सब समझ लिया था।', en: 'Sent by Rustam? Watching the old bank ledger, I had figured it all out.' },
  { sp: 'मुनीम शुक्ला · SHUKLA (OLD ACCOUNTANT)', hi: 'टोइंग का पैसा गोदाम के मुनीम ने नहीं, बल्कि यूनियन के ही एक हाथ ने भुनाया — हर पर्ची का पैसा उसी खाते में गया है।', en: 'The towing money was not cashed by the warehouse clerk — one of the union’s own men did it; every receipt’s money went into that same account.' },
  { sp: 'अर्जुन · ARJUN', hi: 'तो सारा हिसाब यूनियन के अंदर ही खेला गया… अब मुझे नाम चाहिए।', en: 'So the whole game was played inside the union itself… now I need a name.' },
  { sp: 'मुनीम शुक्ला · SHUKLA (OLD ACCOUNTANT)', hi: 'नाम मेरे रजिस्टर में दर्ज है — वह कागज़ सुरक्षित रखना। यह लो, मेरी तरफ़ से कुछ मदद।', en: 'The name is in my register — keep that paper safe. Take this from my side.' },
];

const REWARD5 = 900;
const CLUE5_HI = 'अगला काम: कल शाम, होटल सूर्या की छत — यूनियन का हिसाब रखने वाला आदमी वहीं मिलेगा।';
const CLUE5_EN = 'Next job: tomorrow evening, Hotel Surya rooftop — the man who keeps the union’s books will be there.';

// ---------- next mission: Hotel Surya ----------
const HOTEL = { x: 11.4, z: -6.08 };        // Harish, the union bookkeeper, at the Hotel Surya service door
const HOTEL_RING = { rx: 11.4, ry: 0.18, rz: -5.35 };

const STEPS6 = [
  { hi: 'होटल सूर्या के सर्विस दरवाज़े पहुँचो — उत्तर फुटपाथ', en: 'Reach the Hotel Surya service door on the north footpath' },
  { hi: 'बुककीपर हरीश से बात करो', en: 'Talk to Harish, the union bookkeeper' },
];

const HARISH_LOOK = {
  skin: '#a0714e', shirt: '#9aa3ad', lower: '#33363d', hair: '#211a15',
  lowerType: 'pants', moustache: true, scale: 0.97,
};

const HOTEL_CARDS = [
  { sp: 'बाबू हरीश · HARISH (BOOKKEEPER)', hi: 'तुम शुक्ला जी की तरफ़ से आए हो? मैंने ही यूनियन का हिसाब रखा था — और हर पर्ची की कॉपी भी रख छोड़ी।', en: 'Sent by Shukla? I kept the union’s books — and I kept a copy of every receipt too.' },
  { sp: 'अर्जुन · ARJUN', hi: 'तो बताओ, टोइंग का पैसा किसने भुनाया?', en: 'Then tell me, who cashed the towing money?' },
  { sp: 'बाबू हरीश · HARISH (BOOKKEEPER)', hi: 'यूनियन का ही कोषाध्यक्ष — मेहता जी। हर पर्ची का पैसा उन्हीं के खाते में गया। नाम मेरी कॉपी में लिखा है।', en: 'The union’s own treasurer — Mehta ji. Every receipt’s money went into his account. His name is in my copy.' },
  { sp: 'अर्जुन · ARJUN', hi: 'तो सारा खेल यूनियन के अंदर ही चला… अब सबूत कहाँ मिलेंगे?', en: 'So the whole game ran inside the union itself… where will I find the proof?' },
  { sp: 'बाबू हरीश · HARISH (BOOKKEEPER)', hi: 'यह लो, मेरी तरफ़ से कुछ मदद — और यह पता। बाकी तुम्हारा काम।', en: 'Take this from my side — and this address. The rest is up to you.' },
];

const REWARD6 = 1000;
const CLUE6_HI = 'अगला काम: कल रात, पुराना बंदरगाह गोदाम — कोषाध्यक्ष मेहता से हिसाब माँगना।';
const CLUE6_EN = 'Next job: tomorrow night, the old dock warehouse — demand the accounts from treasurer Mehta.';

// ---------- next mission: Dock Warehouse ----------
const DOCK = { x: 18.85, z: -6.02 };         // Mehta, the union treasurer, at the dock warehouse gate
const DOCK_RING = { rx: 18.85, ry: 0.18, rz: -5.45 };

const STEPS7 = [
  { hi: 'पुराने बंदरगाह गोदाम के गेट पहुँचो — पूर्वी छोर', en: 'Reach the old dock warehouse gate at the east end' },
  { hi: 'कोषाध्यक्ष मेहता से हिसाब माँगो', en: 'Confront treasurer Mehta about the accounts' },
];

const MEHTA_LOOK = {
  skin: '#9a6a48', shirt: '#e2d6b8', lower: '#d8d2c4', hair: '#1c1612',
  lowerType: 'pants', longKurta: true, moustache: true, scale: 1.03,
};

const DOCK_CARDS = [
  { sp: 'कोषाध्यक्ष मेहता · MEHTA (TREASURER)', hi: 'तुम हरीश की तरफ़ से आए हो? मुझे पता था वह एक दिन हिसाब खोल देगा।', en: 'Sent by Harish? I knew one day he would open the books.' },
  { sp: 'अर्जुन · ARJUN', hi: 'हर पर्ची का पैसा तुम्हारे खाते में गया — टोइंग हो या खाली स्लिप, सब तुम्हारा हिसाब। जवाब दो।', en: 'Every receipt’s money went into your account — towing or empty slip, all of it your doing. Answer me.' },
  { sp: 'कोषाध्यक्ष मेहता · MEHTA (TREASURER)', hi: 'हाँ, मैंने ही पैसा रोका… पर सारा नहीं। ऊपर वाले ने कहा था — गैराज को फँसाओ, बाकी हिसाब मैं रखूँगा।', en: 'Yes, I held the money back… but not all of it. The man upstairs said: trap the garage, I’ll keep the rest of the accounts.' },
  { sp: 'अर्जुन · ARJUN', hi: 'ऊपर वाला कौन?', en: 'Who is the man upstairs?' },
  { sp: 'कोषाध्यक्ष मेहता · MEHTA (TREASURER)', hi: 'यह लो, मेरी तरफ़ से कुछ मदद — और नाम। बंदरगाह का मालिक ही सब चला रहा है। बाकी तुम्हारा काम।', en: 'Take this from my side — and a name. The dock owner is running it all. The rest is up to you.' },
];

const REWARD7 = 900;
const CLUE7_HI = 'अगला काम: कल सुबह, नयापुर पुलिस चौकी के बाहर — बंदरगाह मालिक के खिलाफ रिपोर्ट दर्ज करानी है।';
const CLUE7_EN = 'Next job: tomorrow morning, outside Nayapur police post — file a report against the dock owner.';

// ---------- next mission: Nayapur Police Post ----------
const POST = { x: -18.5, z: 5.92 };          // duty officer outside the Nayapur police post
const POST_RING = { rx: -18.5, ry: 0.18, rz: 5.0 };

const STEPS8 = [
  { hi: 'नयापुर पुलिस चौकी पहुँचो — दक्षिण-पश्चिम फुटपाथ', en: 'Reach the Nayapur police post on the south-west footpath' },
  { hi: 'ड्यूटी ऑफिसर के पास रिपोर्ट दर्ज कराओ', en: 'File the report with the duty officer' },
];

const DUTY_LOOK = {
  skin: '#9c6c4a', shirt: '#c2b184', lower: '#4c4a3a', hair: '#1a1512',
  lowerType: 'pants', moustache: true, scale: 1.0,
};

const POST_CARDS = [
  { sp: 'ड्यूटी ऑफिसर · DUTY OFFICER', hi: 'हाँ, बोलो? चौकी पर इतनी सुबह कौन मुसीबत लेकर आया है?', en: 'Yes, speak? Who brings trouble to the post this early?' },
  { sp: 'अर्जुन · ARJUN', hi: 'बंदरगाह मालिक के खिलाफ रिपोर्ट दर्ज करानी है — टोइंग का पैसा, गोदाम का हिसाब, सब उसी के नाम।', en: 'I need a report filed against the dock owner — the towing money, the warehouse accounts, all in his name.' },
  { sp: 'ड्यूटी ऑफिसर · DUTY OFFICER', hi: 'मेहता का हिसाब और हरीश की कॉपी — यह तो पक्का सबूत है। रिपोर्ट लिख ली गई; उस मालिक को अब चौकी बुलाना पड़ेगा।', en: 'Mehta’s ledger and Harish’s copy — solid proof. The report is written; that owner will have to be called to the post now.' },
  { sp: 'ड्यूटी ऑफिसर · DUTY OFFICER', hi: 'यह लो, चौकी की तरफ़ से कुछ मदद — और एक बात: असली हिसाब उसकी हवेली में ही छिपा है।', en: 'Take this from the post — and one thing: the real accounts are hidden in his mansion.' },
];

const REWARD8 = 850;
const CLUE8_HI = 'अगला काम: कल शाम, बंदरगाह मालिक की हवेली — वहीं असली हिसाब छिपा है।';
const CLUE8_EN = 'Next job: tomorrow evening, the dock owner’s mansion — the real accounts are hidden there.';

export class Mission {
  constructor(scene, world, ring, showToast) {
    this.ring = ring;
    this.showToast = showToast;
    this.world = world;
    this.step = 0;
    this.done = false;
    this.choice = -1;
    this.branch = -1;
    this.money = 0;
    this.clueHi = '';
    this._distTxt = '';

    // follow-up mission state
    this.m2active = false;
    this.m2done = false;
    this.m2step = 0;
    this.m2pending = false;
    this.clue2Hi = '';

    // next mission state (Warehouse Lane)
    this.m3active = false;
    this.m3done = false;
    this.m3step = 0;
    this.m3pending = false;
    this.clue3Hi = '';

    // next mission state (Sai Apartments)
    this.m4active = false;
    this.m4done = false;
    this.m4step = 0;
    this.m4pending = false;
    this.clue4Hi = '';

    // next mission state (Nayapur Bank)
    this.m5active = false;
    this.m5done = false;
    this.m5step = 0;
    this.m5pending = false;
    this.clue5Hi = '';

    // next mission state (Hotel Surya)
    this.m6active = false;
    this.m6done = false;
    this.m6step = 0;
    this.m6pending = false;
    this.clue6Hi = '';

    // next mission state (Dock Warehouse)
    this.m7active = false;
    this.m7done = false;
    this.m7step = 0;
    this.m7pending = false;
    this.clue7Hi = '';

    // next mission state (Nayapur Police Post)
    this.m8active = false;
    this.m8done = false;
    this.m8step = 0;
    this.m8pending = false;
    this.clue8Hi = '';

    this.queue = [];
    this.qi = 0;
    this.afterQueue = null;
    this.awaitChoice = false;
    this._card = null;

    this._buildProps(scene, world);
    this._buildFollowUpProps(scene, world);
    this._buildMission3Props(scene, world);
    this._buildMission4Props(scene, world);
    this._buildMission5Props(scene, world);
    this._buildMission6Props(scene, world);
    this._buildMission7Props(scene, world);
    this._buildMission8Props(scene, world);

    // HUD / dialogue DOM
    this.objKicker = document.getElementById('objKicker');
    this.objTitle = document.getElementById('objTitle');
    this.objDist = document.getElementById('objDist');
    this.objList = document.getElementById('objList');
    this.moneyVal = document.getElementById('moneyVal');
    this.dialog = document.getElementById('dialog');
    this.dlgSpeaker = document.getElementById('dlgSpeaker');
    this.dlgHi = document.getElementById('dlgHi');
    this.dlgEn = document.getElementById('dlgEn');
    this.dlgChoices = document.getElementById('dlgChoices');
    this.dlgNext = document.getElementById('dlgNext');

    this.dialog.addEventListener('click', () => this.advance());

    this.render();
  }

  _buildProps(scene, world) {
    // Meher at the print shop front
    const mb = buildPerson(MEHER_LOOK);
    this.meher = mb.group;
    this.meher.position.set(MEHER.x, world.groundHeight(MEHER.x, MEHER.z), MEHER.z);
    this.meher.rotation.y = Math.PI;
    scene.add(this.meher);

    // duplicate receipt on the garage workbench
    const rg = new THREE.Group();
    rg.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.26), lam('#f1e7c8')));
    for (let i = 0; i < 3; i++) {
      const ln = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.006, 0.02), lam('#5b5346'));
      ln.position.set(-0.03, 0.014, -0.06 + i * 0.06);
      rg.add(ln);
    }
    rg.position.set(RECEIPT.x, 1.062, 11.15);
    rg.rotation.y = 0.25;
    scene.add(rg);
    this.receipt = rg;

    // railway yard sign + freight register desk
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 0.62),
      new THREE.MeshBasicMaterial({ map: signTexture('रेलवे यार्ड', 'RAILWAY YARD · FREIGHT', '#4a3b2a', '#ffe9c9') })
    );
    sign.position.set(18.1, 3.0, 6.44);
    sign.rotation.y = Math.PI;
    scene.add(sign);

    const G = 0.15;
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 0.55), lam('#7a5c3e'));
    desk.position.set(18.6, G + 0.45, 6.05);
    scene.add(desk);
    const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.32), lam('#7a2f2a'));
    ledger.position.set(18.55, G + 0.935, 6.0);
    scene.add(ledger);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.28), lam('#efe6cf'));
    pages.position.set(18.55, G + 0.985, 6.0);
    scene.add(pages);

    world.colliders.push({ x0: 18.05, y0: G, x1: 19.15, y1: G + 0.95, z0: 5.77, z1: 6.33 });
  }

  _buildFollowUpProps(scene, world) {
    // Branch A: union office contact + sign on the north-east footpath by Hotel Surya
    const ug = new THREE.Group();
    const bb = buildPerson(BHATIA_LOOK);
    bb.group.position.set(UNION.x, world.groundHeight(UNION.x, UNION.z), UNION.z);
    bb.group.rotation.y = 0;
    ug.add(bb.group);
    const usign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.68),
      new THREE.MeshBasicMaterial({ map: signTexture('ट्रांसपोर्ट यूनियन', 'TRANSPORT UNION OFFICE', '#2f4a6b', '#fff3dd') })
    );
    usign.position.set(17.4, 3.0, -6.44);
    ug.add(usign);
    ug.visible = false;
    scene.add(ug);
    this.unionGrp = ug;

    // Branch B: old friend's note on a crate in the back lane beside Meher Press
    const ng = new THREE.Group();
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), lam('#7a5c3e'));
    crate.position.set(5.08, 0.21, 15.5);
    ng.add(crate);
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.02, 0.2), lam('#f3ead0'));
    paper.position.set(NOTE_SPOT.x, 0.435, 15.42);
    paper.rotation.y = 0.3;
    ng.add(paper);
    for (let i = 0; i < 2; i++) {
      const ln = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.006, 0.015), lam('#5b5346'));
      ln.position.set(NOTE_SPOT.x - 0.01 - i * 0.02, 0.447, 15.4 + i * 0.05);
      ln.rotation.y = 0.3;
      ng.add(ln);
    }
    ng.visible = false;
    scene.add(ng);
    this.noteGrp = ng;
  }

  _buildMission3Props(scene, world) {
    const G = 0.15;
    const g = new THREE.Group();

    // red delivery truck parked on the east loading bay (built with local forward +Z, cab faces west)
    const truck = new THREE.Group();
    const red = lam('#9c2b24'), redDark = lam('#7a211c'), dark = lam('#26272a');
    const glass = new THREE.MeshLambertMaterial({ color: '#33454f' });
    const B = (w, h, d, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); truck.add(m); return m;
    };
    B(1.5, 0.35, 3.9, dark, 0, 0.55, 0);              // chassis
    B(1.75, 1.45, 2.5, red, 0, 1.5, -0.62);           // cargo box
    B(1.65, 1.15, 1.1, red, 0, 1.28, 1.4);            // cab
    B(1.45, 0.5, 0.05, glass, 0, 1.52, 1.96);         // windshield
    B(0.9, 0.12, 0.05, dark, 0, 1.0, 1.96);           // grille
    B(1.7, 0.2, 0.14, dark, 0, 0.55, 2.0);            // front bumper
    B(1.7, 0.2, 0.14, dark, 0, 0.55, -1.95);          // rear bumper
    const lampF = new THREE.MeshBasicMaterial({ color: '#ffe9a8' });
    const lampR = new THREE.MeshBasicMaterial({ color: '#b93a2c' });
    B(0.28, 0.14, 0.05, lampF, 0.55, 0.85, 1.99);
    B(0.28, 0.14, 0.05, lampF, -0.55, 0.85, 1.99);
    B(0.24, 0.13, 0.05, lampR, 0.65, 0.75, -1.98);
    B(0.24, 0.13, 0.05, lampR, -0.65, 0.75, -1.98);
    B(1.2, 0.9, 0.04, redDark, 0, 1.5, -1.88);        // rear door panel
    const tyreGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12);
    tyreGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-0.82, 1.3], [0.82, 1.3], [-0.82, -1.25], [0.82, -1.25]]) {
      const w = new THREE.Mesh(tyreGeo, lam('#1e1e20'));
      w.position.set(wx, 0.38, wz); truck.add(w);
    }
    truck.position.set(WAREHOUSE.x, G, WAREHOUSE.z);
    truck.rotation.y = -Math.PI / 2;
    g.add(truck);

    // Irfan, the warehouse contact, beside the cab
    const cb = buildPerson(IRFAN_LOOK);
    cb.group.position.set(CONTACT.x, world.groundHeight(CONTACT.x, CONTACT.z), CONTACT.z);
    cb.group.rotation.y = 0;
    g.add(cb.group);

    // the bundle parcel beside the contact
    const bundle = new THREE.Group();
    bundle.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.46), lam('#a8834f')));
    const ropeMat = lam('#5a4630');
    for (const z of [-0.1, 0.1]) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.44, 0.035), ropeMat);
      r.position.z = z; bundle.add(r);
    }
    bundle.add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.48), ropeMat));
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.11), lam('#f3ead0'));
    tag.position.set(0.18, 0.225, 0.1); tag.rotation.y = 0.3; bundle.add(tag);
    bundle.position.set(15.15, G + 0.21, -3.72);
    g.add(bundle);
    this.bundle = bundle;

    g.visible = false;
    scene.add(g);
    this.truckGrp = g;

    // solid truck box: only added to the world colliders while the truck is on stage
    this.truckCollider = { x0: 15.35, y0: G, x1: 19.45, y1: 2.35, z0: -4.74, z1: -2.98 };
  }

  _buildMission4Props(scene, world) {
    const g = new THREE.Group();
    const rb = buildPerson(RUSTAM_LOOK);
    rb.group.position.set(SAI.x, world.groundHeight(SAI.x, SAI.z), SAI.z);
    rb.group.rotation.y = Math.PI; // faces the road like the other shop-front contacts
    g.add(rb.group);
    g.visible = false;
    scene.add(g);
    this.saiGrp = g;
  }

  _buildMission5Props(scene, world) {
    const g = new THREE.Group();
    const sb = buildPerson(SHUKLA_LOOK);
    sb.group.position.set(BANK.x, world.groundHeight(BANK.x, BANK.z), BANK.z);
    sb.group.rotation.y = 0; // faces the road from the north footpath
    g.add(sb.group);
    g.visible = false;
    scene.add(g);
    this.bankGrp = g;
  }

  _buildMission6Props(scene, world) {
    const g = new THREE.Group();
    const hb = buildPerson(HARISH_LOOK);
    hb.group.position.set(HOTEL.x, world.groundHeight(HOTEL.x, HOTEL.z), HOTEL.z);
    hb.group.rotation.y = 0; // faces the road from the north footpath
    g.add(hb.group);
    g.visible = false;
    scene.add(g);
    this.hotelGrp = g;
  }

  _buildMission7Props(scene, world) {
    const g = new THREE.Group();
    const G = 0.15;

    // small dock-warehouse gate prop against the east corner wall
    const frameMat = lam('#4a4640'), panelMat = lam('#616a75'), ribMat = lam('#4c5560');
    const post = (x) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 0.16), frameMat);
      m.position.set(x, G + 1.125, -6.4); g.add(m);
    };
    post(18.2); post(19.58);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 2.05, 0.06), panelMat);
    panel.position.set(18.89, G + 1.02, -6.42); g.add(panel);
    for (let i = 0; i < 5; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.05, 0.08), ribMat);
      rib.position.set(18.45 + i * 0.22, G + 1.02, -6.4); g.add(rib);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.09, 0.1), frameMat);
    bar.position.set(18.89, G + 2.12, -6.39); g.add(bar);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.1), lam('#8d8f92'));
    handle.position.set(19.12, G + 1.05, -6.37); g.add(handle);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.3),
      new THREE.MeshBasicMaterial({ map: signTexture('डॉक गोदाम', 'DOCK WAREHOUSE', '#3a4a55', '#e8e2c8') })
    );
    sign.position.set(18.89, G + 2.32, -6.42);
    sign.rotation.y = 0;
    g.add(sign);

    // treasurer Mehta waits in front of the gate
    const mb = buildPerson(MEHTA_LOOK);
    mb.group.position.set(DOCK.x, world.groundHeight(DOCK.x, DOCK.z), DOCK.z);
    mb.group.rotation.y = 0;
    g.add(mb.group);

    g.visible = false;
    scene.add(g);
    this.dockGrp = g;
  }

  _buildMission8Props(scene, world) {
    const g = new THREE.Group();
    const G = 0.15;

    // small police post gate/sign on the south-west footpath
    const postMat = lam('#3c4a66'), boardMat = lam('#1c3f8f');
    const postAt = (x) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.3, 0.14), postMat);
      m.position.set(x, G + 1.15, 6.36); g.add(m);
    };
    postAt(-19.7); postAt(-17.3);
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.64, 0.08), boardMat);
    board.position.set(-18.5, G + 2.28, 6.36); g.add(board);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.46, 0.52),
      new THREE.MeshBasicMaterial({ map: signTexture('नयापुर पुलिस चौकी', 'NAYAPUR POLICE POST', '#1c3f8f', '#ffffff') })
    );
    sign.position.set(-18.5, G + 2.28, 6.3);
    sign.rotation.y = Math.PI;
    g.add(sign);
    // blue/white boom barrier across the front
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.1, 0.08),
        i % 2 === 0 ? lam('#e8e6dd') : lam('#1c3f8f')
      );
      seg.position.set(-19.45 + i * 0.42, G + 0.95, 6.34);
      g.add(seg);
    }
    // notice board fixed to the right post
    const notice = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.12), lam('#d9d3c0'));
    notice.position.set(-17.3, G + 1.52, 6.24); g.add(notice);

    // duty officer waits in front of the post
    const db = buildPerson(DUTY_LOOK);
    const capMat = lam('#5f5330'), capDark = lam('#262115');
    const badgeMat = new THREE.MeshBasicMaterial({ color: '#d8b14a' });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.158, 0.11, 10), capMat);
    crown.position.set(0, 0.128, -0.005); db.head.add(crown);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.03, 10), capMat);
    top.position.set(0, 0.195, -0.005); db.head.add(top);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.163, 0.035, 10), capDark);
    band.position.set(0, 0.088, -0.005); db.head.add(band);
    const peak = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.15), capDark);
    peak.position.set(0, 0.078, 0.155); peak.rotation.x = 0.18; db.head.add(peak);
    const badgeM = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), badgeMat);
    badgeM.position.set(0, 0.135, 0.148); db.head.add(badgeM);
    db.group.position.set(POST.x, world.groundHeight(POST.x, POST.z), POST.z);
    db.group.rotation.y = Math.PI; // faces the road from the south footpath
    g.add(db.group);

    g.visible = false;
    scene.add(g);
    this.policeGrp = g;
  }

  _setTruckVisible(on) {
    if (!this.truckGrp) return;
    this.truckGrp.visible = on;
    if (!this.world || !this.truckCollider) return;
    const cols = this.world.colliders;
    const i = cols.indexOf(this.truckCollider);
    if (on && i === -1) cols.push(this.truckCollider);
    else if (!on && i !== -1) cols.splice(i, 1);
  }

  // ---------- dialogue ----------
  inDialog() { return !this.dialog.hidden; }

  // public helper so other systems (e.g. shops) can show a bilingual card
  openCards(cards, onDone) {
    this._open(cards, onDone || null);
  }

  _open(cards, onDone) {
    this.queue = cards;
    this.qi = 0;
    this.afterQueue = onDone || null;
    this.awaitChoice = false;
    this.dialog.hidden = false;
    this._show();
  }

  _show() {
    const card = this.queue[this.qi];
    this._card = card;
    this.dlgSpeaker.textContent = card.sp || '';
    this.dlgHi.textContent = card.hi;
    this.dlgEn.textContent = card.en;
    if (card.choices) {
      this.awaitChoice = true;
      this.dlgChoices.hidden = false;
      this.dlgChoices.innerHTML = '';
      this.dlgNext.hidden = true;
      card.choices.forEach((ch, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = `${ch.hi} · ${ch.en}`;
        btn.addEventListener('click', (e) => { e.stopPropagation(); this._pick(i); });
        this.dlgChoices.appendChild(btn);
      });
    } else {
      this.dlgChoices.hidden = true;
      this.dlgNext.hidden = false;
    }
  }

  advance() {
    if (!this.inDialog() || this.awaitChoice) return;
    this.qi += 1;
    if (this.qi >= this.queue.length) {
      const cb = this.afterQueue;
      this._close();
      if (cb) cb();
    } else {
      this._show();
    }
  }

  _close() {
    this.dialog.hidden = true;
    this.queue = [];
    this.qi = 0;
    this.afterQueue = null;
    this.awaitChoice = false;
    this._card = null;
  }

  _pick(i) {
    if (!this.awaitChoice || !this._card) return;
    const ch = this._card.choices[i];
    if (!ch) return;
    this._close();
    if (typeof ch.pick === 'function') ch.pick();
    else if (i === 0) this._finish(0);
    else if (i === 1) this._finish(1);
  }

  // ---------- mission flow ----------
  setStep(n) {
    this.step = n;
    this.render();
  }

  _finish(choice) {
    this.done = true;
    this.step = 4;
    this.choice = choice;
    this.clueHi = CLUE_HI[choice];
    this.money += REWARD;
    this.moneyVal.textContent = String(this.money);
    stats.missionDone();

    const line = choice === 0
      ? 'सच अब छिपना नहीं चाहिए। संघ को पूरी बात बताऊँगा।'
      : 'उसने एक मौका माँगा था। दो दिन और… फिर हिसाब।';
    const lineEn = choice === 0
      ? "The truth can't stay hidden any longer. I'll tell the union everything."
      : 'He asked for one chance. Two more days… then we settle it.';

    const cards = [
      { sp: 'अर्जुन · ARJUN', hi: line, en: lineEn },
      { sp: 'मिशन पूरा · DO PARCHIYAN', hi: `पुरस्कार: ₹${REWARD.toLocaleString('en-IN')} · ${this.clueHi}`, en: `Reward: ₹${REWARD.toLocaleString('en-IN')} · ${CLUE_EN[choice]}` },
    ];
    this.render();
    this.showToast(`मिशन पूरा — ₹${REWARD.toLocaleString('en-IN')} मिले`);
    this.m2pending = true;
    this._open(cards, () => this.startFollowUp());
  }

  // ---------- follow-up mission: Union Office ----------
  startFollowUp() {
    if (this.m2active) return;
    this.m2pending = false;
    this.m2active = true;
    this.m2done = false;
    this.m2step = 0;
    this.branch = this.choice;
    if (this.branch === 0) this.unionGrp.visible = true;
    else this.noteGrp.visible = true;
    this.render();
  }

  _finish2() {
    this.m2done = true;
    this.m2step = 2;
    this.money += REWARD2;
    this.moneyVal.textContent = String(this.money);
    stats.missionDone();
    this.clue2Hi = this.branch === 0 ? CLUE2A_HI : CLUE2B_HI;
    const clueEn = this.branch === 0 ? CLUE2A_EN : CLUE2B_EN;
    if (this.noteGrp) this.noteGrp.visible = false;
    this.render();
    this.showToast(`मिशन पूरा — ₹${REWARD2} मिले`);
    this.m3pending = true;
    this._open([
      {
        sp: 'मिशन पूरा · UNION OFFICE',
        hi: `पुरस्कार: ₹${REWARD2} · ${this.clue2Hi}`,
        en: `Reward: ₹${REWARD2} · ${clueEn}`,
      },
    ], () => this.startMission3());
  }

  // ---------- next mission: Warehouse Lane ----------
  startMission3() {
    if (this.m3active) return;
    this.m3pending = false;
    this.m3active = true;
    this.m3done = false;
    this.m3step = 0;
    this._setTruckVisible(true);
    if (this.bundle) this.bundle.visible = true;
    this.render();
  }

  _finish3() {
    this.m3done = true;
    this.m3step = 2;
    this.money += REWARD3;
    this.moneyVal.textContent = String(this.money);
    stats.missionDone();
    this.clue3Hi = CLUE3_HI;
    if (this.bundle) this.bundle.visible = false;
    this.render();
    this.showToast(`मिशन पूरा — ₹${REWARD3} मिले`);
    this.m4pending = true;
    this._open([
      {
        sp: 'मिशन पूरा · WAREHOUSE LANE',
        hi: `पुरस्कार: ₹${REWARD3} · ${CLUE3_HI}`,
        en: `Reward: ₹${REWARD3} · ${CLUE3_EN}`,
      },
    ], () => this.startMission4());
  }

  // ---------- next mission: Sai Apartments ----------
  startMission4() {
    if (this.m4active) return;
    this.m4pending = false;
    this.m4active = true;
    this.m4done = false;
    this.m4step = 0;
    if (this.saiGrp) this.saiGrp.visible = true;
    this.render();
  }

  _finish4() {
    this.m4done = true;
    this.m4step = 2;
    this.money += REWARD4;
    this.moneyVal.textContent = String(this.money);
    stats.missionDone();
    this.clue4Hi = CLUE4_HI;
    this.render();
    this.showToast(`मिशन पूरा — ₹${REWARD4} मिले`);
    this.m5pending = true;
    this._open([
      {
        sp: 'मिशन पूरा · SAI APARTMENTS',
        hi: `पुरस्कार: ₹${REWARD4} · ${CLUE4_HI}`,
        en: `Reward: ₹${REWARD4} · ${CLUE4_EN}`,
      },
    ], () => this.startMission5());
  }

  // ---------- next mission: Nayapur Bank ----------
  startMission5() {
    if (this.m5active) return;
    this.m5pending = false;
    this.m5active = true;
    this.m5done = false;
    this.m5step = 0;
    if (this.bankGrp) this.bankGrp.visible = true;
    this.render();
  }

  _finish5() {
    this.m5done = true;
    this.m5step = 2;
    this.money += REWARD5;
    this.moneyVal.textContent = String(this.money);
    stats.missionDone();
    this.clue5Hi = CLUE5_HI;
    this.render();
    this.showToast(`मिशन पूरा — ₹${REWARD5} मिले`);
    this.m6pending = true;
    this._open([
      {
        sp: 'मिशन पूरा · NAYAPUR BANK',
        hi: `पुरस्कार: ₹${REWARD5} · ${CLUE5_HI}`,
        en: `Reward: ₹${REWARD5} · ${CLUE5_EN}`,
      },
    ], () => this.startMission6());
  }

  // ---------- next mission: Hotel Surya ----------
  startMission6() {
    if (this.m6active) return;
    this.m6pending = false;
    this.m6active = true;
    this.m6done = false;
    this.m6step = 0;
    if (this.hotelGrp) this.hotelGrp.visible = true;
    this.render();
  }

  _finish6() {
    this.m6done = true;
    this.m6step = 2;
    this.money += REWARD6;
    this.moneyVal.textContent = String(this.money);
    stats.missionDone();
    this.clue6Hi = CLUE6_HI;
    this.render();
    this.showToast(`मिशन पूरा — ₹${REWARD6} मिले`);
    this.m7pending = true;
    this._open([
      {
        sp: 'मिशन पूरा · HOTEL SURYA',
        hi: `पुरस्कार: ₹${REWARD6} · ${CLUE6_HI}`,
        en: `Reward: ₹${REWARD6} · ${CLUE6_EN}`,
      },
    ], () => this.startMission7());
  }

  // ---------- next mission: Dock Warehouse ----------
  startMission7() {
    if (this.m7active) return;
    this.m7pending = false;
    this.m7active = true;
    this.m7done = false;
    this.m7step = 0;
    if (this.dockGrp) this.dockGrp.visible = true;
    this.render();
  }

  _finish7() {
    this.m7done = true;
    this.m7step = 2;
    this.money += REWARD7;
    this.moneyVal.textContent = String(this.money);
    stats.missionDone();
    this.clue7Hi = CLUE7_HI;
    this.render();
    this.showToast(`मिशन पूरा — ₹${REWARD7} मिले`);
    this.m8pending = true;
    this._open([
      {
        sp: 'मिशन पूरा · DOCK WAREHOUSE',
        hi: `पुरस्कार: ₹${REWARD7} · ${CLUE7_HI}`,
        en: `Reward: ₹${REWARD7} · ${CLUE7_EN}`,
      },
    ], () => this.startMission8());
  }

  // ---------- next mission: Nayapur Police Post ----------
  startMission8() {
    if (this.m8active) return;
    this.m8pending = false;
    this.m8active = true;
    this.m8done = false;
    this.m8step = 0;
    if (this.policeGrp) this.policeGrp.visible = true;
    this.render();
  }

  _finish8() {
    this.m8done = true;
    this.m8step = 2;
    this.money += REWARD8;
    this.moneyVal.textContent = String(this.money);
    stats.missionDone();
    this.clue8Hi = CLUE8_HI;
    this.render();
    this.showToast(`मिशन पूरा — ₹${REWARD8} मिले`);
    this._open([
      {
        sp: 'मिशन पूरा · NAYAPUR POLICE POST',
        hi: `पुरस्कार: ₹${REWARD8} · ${CLUE8_HI}`,
        en: `Reward: ₹${REWARD8} · ${CLUE8_EN}`,
      },
    ], null);
  }

  _d(p, x, z) { return Math.hypot(p.x - x, p.z - z); }

  nearestAction(player) {
    if (this.inDialog()) return null;
    const px = player.x, pz = player.z;
    if (this.m8active) {
      if (this.m8done || this.m8step !== 1) return null;
      if (this._d(POST, px, pz) < 2.3) {
        return { key: 'post', label: coarse ? 'BAAT KARO' : 'E dabao · रिपोर्ट दर्ज कराओ' };
      }
      return null;
    }
    if (this.m7active) {
      if (this.m7done || this.m7step !== 1) return null;
      if (this._d(DOCK, px, pz) < 2.3) {
        return { key: 'dock', label: coarse ? 'BAAT KARO' : 'E dabao · मेहता से बात करो' };
      }
      return null;
    }
    if (this.m6active) {
      if (this.m6done || this.m6step !== 1) return null;
      if (this._d(HOTEL, px, pz) < 2.3) {
        return { key: 'hotel', label: coarse ? 'BAAT KARO' : 'E dabao · हरीश से बात करो' };
      }
      return null;
    }
    if (this.m5active) {
      if (this.m5done || this.m5step !== 1) return null;
      if (this._d(BANK, px, pz) < 2.3) {
        return { key: 'bank', label: coarse ? 'BAAT KARO' : 'E dabao · शुक्ला से बात करो' };
      }
      return null;
    }
    if (this.m4active) {
      if (this.m4done || this.m4step !== 1) return null;
      if (this._d(SAI, px, pz) < 2.3) {
        return { key: 'sai', label: coarse ? 'BAAT KARO' : 'E dabao · रुस्तम से बात करो' };
      }
      return null;
    }
    if (this.m3active) {
      if (this.m3done || this.m3step !== 1) return null;
      if (this._d(CONTACT, px, pz) < 2.3) {
        return { key: 'warehouse', label: coarse ? 'BAAT KARO' : 'E dabao · इरफ़ान से बात करो' };
      }
      return null;
    }
    if (this.m2active) {
      if (this.m2done || this.m2step !== 1) return null;
      if (this.branch === 0 && this._d(UNION, px, pz) < 2.3) {
        return { key: 'union', label: coarse ? 'BAAT KARO' : 'E dabao · भाटिया से बात करो' };
      }
      if (this.branch === 1 && this._d(NOTE_SPOT, px, pz) < 1.9) {
        return { key: 'note', label: coarse ? 'चिट्ठी उठाओ' : 'E dabao · चिट्ठी उठाओ' };
      }
      return null;
    }
    if (this.done) return null;
    if (this.step === 0 && this._d(MEHER, px, pz) < 2.3) {
      return { key: 'talk', label: coarse ? 'BAAT KARO' : 'E dabao · मेहर से बात करो' };
    }
    if (this.step === 1 && this._d(RECEIPT, px, pz) < 1.9) {
      return { key: 'receipt', label: coarse ? 'पर्ची उठाओ' : 'E dabao · पर्ची उठाओ' };
    }
    if (this.step === 2 && this._d(YARD, px, pz) < 2.0) {
      return { key: 'ledger', label: coarse ? 'रजिस्टर खोलो' : 'E dabao · रजिस्टर खोलो' };
    }
    return null;
  }

  interact(player) {
    if (this.inDialog()) return;
    if (this.m8active) {
      if (this.m8done || this.m8step !== 1) return;
      if (this._d(POST, player.x, player.z) < 2.3) {
        this._open(POST_CARDS, () => this._finish8());
      }
      return;
    }
    if (this.m7active) {
      if (this.m7done || this.m7step !== 1) return;
      if (this._d(DOCK, player.x, player.z) < 2.3) {
        this._open(DOCK_CARDS, () => this._finish7());
      }
      return;
    }
    if (this.m6active) {
      if (this.m6done || this.m6step !== 1) return;
      if (this._d(HOTEL, player.x, player.z) < 2.3) {
        this._open(HOTEL_CARDS, () => this._finish6());
      }
      return;
    }
    if (this.m5active) {
      if (this.m5done || this.m5step !== 1) return;
      if (this._d(BANK, player.x, player.z) < 2.3) {
        this._open(BANK_CARDS, () => this._finish5());
      }
      return;
    }
    if (this.m4active) {
      if (this.m4done || this.m4step !== 1) return;
      if (this._d(SAI, player.x, player.z) < 2.3) {
        this._open(SAI_CARDS, () => this._finish4());
      }
      return;
    }
    if (this.m3active) {
      if (this.m3done || this.m3step !== 1) return;
      if (this._d(CONTACT, player.x, player.z) < 2.3) {
        this._open(this.branch === 0 ? WAREHOUSE_TALK_A : WAREHOUSE_TALK_B, () => this._finish3());
      }
      return;
    }
    if (this.m2active) {
      if (this.m2done || this.m2step !== 1) return;
      if (this.branch === 0 && this._d(UNION, player.x, player.z) < 2.3) {
        this._open(UNION_CARDS, () => this._finish2());
      } else if (this.branch === 1 && this._d(NOTE_SPOT, player.x, player.z) < 1.9) {
        this._open(NOTE_CARDS, () => this._finish2());
      }
      return;
    }
    if (this.done) return;
    if (this.step === 0 && this._d(MEHER, player.x, player.z) < 2.3) {
      this._open(MEHER_CARDS, () => this.setStep(1));
    } else if (this.step === 1 && this._d(RECEIPT, player.x, player.z) < 1.9) {
      this.receipt.visible = false;
      this.setStep(2);
      this._open(PICKUP_CARD, null);
    } else if (this.step === 2 && this._d(YARD, player.x, player.z) < 2.0) {
      this.setStep(3);
      this._open(MATCH_CARDS, null);
    }
  }

  onReset() {
    if (this.inDialog()) {
      this._close();
      if (!this.done && this.step === 3) this.step = 2; // keep the ledger step replayable
    }
    if (this.m2pending && !this.m2active) this.startFollowUp();
    if (this.m3pending && !this.m3active) this.startMission3();
    if (this.m4pending && !this.m4active) this.startMission4();
    if (this.m5pending && !this.m5active) this.startMission5();
    if (this.m6pending && !this.m6active) this.startMission6();
    if (this.m7pending && !this.m7active) this.startMission7();
    if (this.m8pending && !this.m8active) this.startMission8();
    this.render();
  }

  // ---------- pause menu / save support ----------
  displayName() {
    if (this.m8done) return 'Nayapur Police Post — पूरा';
    if (this.m8active || this.m8pending) return 'Nayapur Police Post';
    if (this.m7done) return 'Dock Warehouse — पूरा';
    if (this.m7active || this.m7pending) return 'Dock Warehouse';
    if (this.m6done) return 'Hotel Surya — पूरा';
    if (this.m6active || this.m6pending) return 'Hotel Surya';
    if (this.m5done) return 'Nayapur Bank — पूरा';
    if (this.m5active || this.m5pending) return 'Nayapur Bank';
    if (this.m4done) return 'Sai Apartments — पूरा';
    if (this.m4active || this.m4pending) return 'Sai Apartments';
    if (this.m3done) return 'Warehouse Lane — पूरा';
    if (this.m3active || this.m3pending) return 'Warehouse Lane';
    if (this.m2done) return 'Union Office — पूरा';
    if (this.m2active || this.m2pending) return 'Union Office';
    return 'Do Parchiyan';
  }

  statusLine() {
    const m = this.objKicker.textContent.replace('मिशन · ', '');
    return `${m} — ${this.objTitle.textContent}`;
  }

  // Read-only rows for the pause-menu Mission Log screen
  logEntries() {
    const c = this.choice;
    const m1 = {
      name: 'Do Parchiyan',
      status: this.done ? 'done' : 'cur',
      hi: this.done
        ? (c === 0 ? 'फ़ैसला: संघ को अभी बताया' : 'फ़ैसला: पुराने दोस्त को मौका दिया')
        : (STEPS[this.step] ? STEPS[this.step].hi : 'चालू'),
      en: this.done
        ? (c === 0 ? 'Decision: told the union now' : 'Decision: gave the old friend a chance')
        : (STEPS[this.step] ? STEPS[this.step].en : 'In progress'),
    };

    const m2status = this.m2done ? 'done' : (this.m2active || this.m2pending ? 'cur' : 'todo');
    const m2 = {
      name: 'Union Office',
      status: m2status,
      hi: m2status === 'todo' ? 'अभी शुरू नहीं हुआ'
        : (this.branch === 0 ? 'रास्ता: यूनियन ऑफिस — भाटिया को पर्ची दी' : 'रास्ता: पुराने दोस्त की चिट्ठी — मेहर प्रेस के पीछे'),
      en: m2status === 'todo' ? 'Not started yet'
        : (this.branch === 0 ? 'Branch: union office — receipt handed to Bhatia' : "Branch: old friend's note — back lane of Meher Press"),
    };

    const m3status = this.m3done ? 'done' : (this.m3active || this.m3pending ? 'cur' : 'todo');
    const m3 = {
      name: 'Warehouse Lane',
      status: m3status,
      hi: m3status === 'done' ? 'बंडल मिला — पर्ची 4471 से मिलान हुआ'
        : m3status === 'cur' ? (STEPS3[this.m3step] ? STEPS3[this.m3step].hi : 'चालू') : 'अभी शुरू नहीं हुआ',
      en: m3status === 'done' ? 'Bundle recovered and matched to receipt 4471'
        : m3status === 'cur' ? (STEPS3[this.m3step] ? STEPS3[this.m3step].en : 'In progress') : 'Not started yet',
    };

    const m4status = this.m4done ? 'done' : (this.m4active || this.m4pending ? 'cur' : 'todo');
    const m4 = {
      name: 'Sai Apartments',
      status: m4status,
      hi: m4status === 'done' ? 'पर्ची 4471 असली मालिक रुस्तम को सौंपी'
        : m4status === 'cur' ? (STEPS4[this.m4step] ? STEPS4[this.m4step].hi : 'चालू') : 'अभी शुरू नहीं हुआ',
      en: m4status === 'done' ? 'Receipt 4471 returned to its owner Rustam'
        : m4status === 'cur' ? (STEPS4[this.m4step] ? STEPS4[this.m4step].en : 'In progress') : 'Not started yet',
    };

    const m5status = this.m5done ? 'done' : (this.m5active || this.m5pending ? 'cur' : 'todo');
    const m5 = {
      name: 'Nayapur Bank',
      status: m5status,
      hi: m5status === 'done' ? 'मुनीम शुक्ला ने बताया — पैसा यूनियन के ही एक हाथ ने भुनाया'
        : m5status === 'cur' ? (STEPS5[this.m5step] ? STEPS5[this.m5step].hi : 'चालू') : 'अभी शुरू नहीं हुआ',
      en: m5status === 'done' ? 'Shukla revealed the money was cashed by one of the union’s own men'
        : m5status === 'cur' ? (STEPS5[this.m5step] ? STEPS5[this.m5step].en : 'In progress') : 'Not started yet',
    };

    const m6status = this.m6done ? 'done' : (this.m6active || this.m6pending ? 'cur' : 'todo');
    const m6 = {
      name: 'Hotel Surya',
      status: m6status,
      hi: m6status === 'done' ? 'बुककीपर हरीश ने नाम बताया — कोषाध्यक्ष मेहता'
        : m6status === 'cur' ? (STEPS6[this.m6step] ? STEPS6[this.m6step].hi : 'चालू') : 'अभी शुरू नहीं हुआ',
      en: m6status === 'done' ? 'Bookkeeper Harish named treasurer Mehta'
        : m6status === 'cur' ? (STEPS6[this.m6step] ? STEPS6[this.m6step].en : 'In progress') : 'Not started yet',
    };

    const m7status = this.m7done ? 'done' : (this.m7active || this.m7pending ? 'cur' : 'todo');
    const m7 = {
      name: 'Dock Warehouse',
      status: m7status,
      hi: m7status === 'done' ? 'कोषाध्यक्ष मेहता ने हिसाब खोल दिए — बंदरगाह मालिक का नाम मिला'
        : m7status === 'cur' ? (STEPS7[this.m7step] ? STEPS7[this.m7step].hi : 'चालू') : 'अभी शुरू नहीं हुआ',
      en: m7status === 'done' ? 'Treasurer Mehta opened the accounts and named the dock owner'
        : m7status === 'cur' ? (STEPS7[this.m7step] ? STEPS7[this.m7step].en : 'In progress') : 'Not started yet',
    };

    const m8status = this.m8done ? 'done' : (this.m8active || this.m8pending ? 'cur' : 'todo');
    const m8 = {
      name: 'Nayapur Police Post',
      status: m8status,
      hi: m8status === 'done' ? 'ड्यूटी ऑफिसर ने बंदरगाह मालिक के खिलाफ रिपोर्ट दर्ज कर ली'
        : m8status === 'cur' ? (STEPS8[this.m8step] ? STEPS8[this.m8step].hi : 'चालू') : 'अभी शुरू नहीं हुआ',
      en: m8status === 'done' ? 'Duty officer filed the report against the dock owner'
        : m8status === 'cur' ? (STEPS8[this.m8step] ? STEPS8[this.m8step].en : 'In progress') : 'Not started yet',
    };

    let clue = '';
    if (this.m8done) clue = this.clue8Hi;
    else if (this.m7done) clue = this.clue7Hi;
    else if (this.m6done) clue = this.clue6Hi;
    else if (this.m5done) clue = this.clue5Hi;
    else if (this.m4done) clue = this.clue4Hi;
    else if (this.m3done) clue = this.clue3Hi;
    else if (this.m2done) clue = this.clue2Hi;
    else if (this.done) clue = this.clueHi;

    return { rows: [m1, m2, m3, m4, m5, m6, m7, m8], clue };
  }

  snapshot() {
    return {
      step: this.step,
      done: this.done,
      choice: this.choice,
      branch: this.branch,
      clueHi: this.clueHi,
      m2active: this.m2active,
      m2done: this.m2done,
      m2step: this.m2step,
      m2pending: this.m2pending,
      clue2Hi: this.clue2Hi,
      m3active: this.m3active,
      m3done: this.m3done,
      m3step: this.m3step,
      m3pending: this.m3pending,
      clue3Hi: this.clue3Hi,
      m4active: this.m4active,
      m4done: this.m4done,
      m4step: this.m4step,
      m4pending: this.m4pending,
      clue4Hi: this.clue4Hi,
      m5active: this.m5active,
      m5done: this.m5done,
      m5step: this.m5step,
      m5pending: this.m5pending,
      clue5Hi: this.clue5Hi,
      m6active: this.m6active,
      m6done: this.m6done,
      m6step: this.m6step,
      m6pending: this.m6pending,
      clue6Hi: this.clue6Hi,
      m7active: this.m7active,
      m7done: this.m7done,
      m7step: this.m7step,
      m7pending: this.m7pending,
      clue7Hi: this.clue7Hi,
      m8active: this.m8active,
      m8done: this.m8done,
      m8step: this.m8step,
      m8pending: this.m8pending,
      clue8Hi: this.clue8Hi,
      policeVisible: this.policeGrp.visible,
      dockVisible: this.dockGrp.visible,
      hotelVisible: this.hotelGrp.visible,
      bankVisible: this.bankGrp.visible,
      saiVisible: this.saiGrp.visible,
      truckVisible: this.truckGrp.visible,
      bundleVisible: this.bundle.visible,
      money: this.money,
      receiptVisible: this.receipt.visible,
      unionVisible: this.unionGrp.visible,
      noteVisible: this.noteGrp.visible,
    };
  }

  restore(s) {
    if (!s || typeof s !== 'object') return;
    this._close();
    this.step = Math.max(0, Math.min(4, s.step | 0));
    this.done = !!s.done;
    this.choice = typeof s.choice === 'number' ? s.choice : -1;
    this.branch = typeof s.branch === 'number' ? s.branch : -1;
    this.clueHi = s.clueHi || '';
    this.m2active = !!s.m2active;
    this.m2done = !!s.m2done;
    this.m2step = Math.max(0, Math.min(2, s.m2step | 0));
    this.m2pending = !!s.m2pending;
    this.clue2Hi = s.clue2Hi || '';
    this.m3active = !!s.m3active;
    this.m3done = !!s.m3done;
    this.m3step = Math.max(0, Math.min(2, s.m3step | 0));
    this.m3pending = !!s.m3pending;
    this.clue3Hi = s.clue3Hi || '';
    this.m4active = !!s.m4active;
    this.m4done = !!s.m4done;
    this.m4step = Math.max(0, Math.min(2, s.m4step | 0));
    this.m4pending = !!s.m4pending;
    this.clue4Hi = s.clue4Hi || '';
    this.m5active = !!s.m5active;
    this.m5done = !!s.m5done;
    this.m5step = Math.max(0, Math.min(2, s.m5step | 0));
    this.m5pending = !!s.m5pending;
    this.clue5Hi = s.clue5Hi || '';
    this.m6active = !!s.m6active;
    this.m6done = !!s.m6done;
    this.m6step = Math.max(0, Math.min(2, s.m6step | 0));
    this.m6pending = !!s.m6pending;
    this.clue6Hi = s.clue6Hi || '';
    this.m7active = !!s.m7active;
    this.m7done = !!s.m7done;
    this.m7step = Math.max(0, Math.min(2, s.m7step | 0));
    this.m7pending = !!s.m7pending;
    this.clue7Hi = s.clue7Hi || '';
    this.m8active = !!s.m8active;
    this.m8done = !!s.m8done;
    this.m8step = Math.max(0, Math.min(2, s.m8step | 0));
    this.m8pending = !!s.m8pending;
    this.clue8Hi = s.clue8Hi || '';
    this.money = s.money | 0;
    this.moneyVal.textContent = String(this.money);
    this.receipt.visible = s.receiptVisible !== false;
    this.unionGrp.visible = !!s.unionVisible;
    this.noteGrp.visible = !!s.noteVisible;
    this.saiGrp.visible = !!s.saiVisible || this.m4active || this.m4done;
    this.bankGrp.visible = !!s.bankVisible || this.m5active || this.m5done;
    this.hotelGrp.visible = !!s.hotelVisible || this.m6active || this.m6done;
    this.dockGrp.visible = !!s.dockVisible || this.m7active || this.m7done;
    this.policeGrp.visible = !!s.policeVisible || this.m8active || this.m8done;
    const truckOn = !!s.truckVisible || this.m3active || this.m3done;
    this._setTruckVisible(truckOn);
    this.bundle.visible = !!s.bundleVisible && truckOn;
    if (!this.done && this.step === 3) this.step = 2; // choice dialog is not stored
    if (this.m2pending && !this.m2active) {
      this.m2pending = false;
      this.m2active = true;
      this.m2done = false;
      this.m2step = 0;
      this.branch = this.choice;
      if (this.branch === 0) this.unionGrp.visible = true;
      else this.noteGrp.visible = true;
    }
    if (this.m3pending && !this.m3active) {
      this.m3pending = false;
      this.m3active = true;
      this.m3done = false;
      this.m3step = 0;
      this._setTruckVisible(true);
      this.bundle.visible = true;
    }
    // saves made before Warehouse Lane existed: move straight on from a finished Union Office
    if (this.m2done && s.m3active === undefined && !this.m3active) {
      this.m3active = true;
      this.m3done = false;
      this.m3step = 0;
      this._setTruckVisible(true);
      this.bundle.visible = true;
    }
    if (this.m4pending && !this.m4active) {
      this.m4pending = false;
      this.m4active = true;
      this.m4done = false;
      this.m4step = 0;
      this.saiGrp.visible = true;
    }
    // saves made before Sai Apartments existed: move straight on from a finished Warehouse Lane
    if (this.m3done && s.m4active === undefined && !this.m4active) {
      this.m4active = true;
      this.m4done = false;
      this.m4step = 0;
      this.saiGrp.visible = true;
    }
    if (this.m5pending && !this.m5active) {
      this.m5pending = false;
      this.m5active = true;
      this.m5done = false;
      this.m5step = 0;
      this.bankGrp.visible = true;
    }
    // saves made before Nayapur Bank existed: move straight on from a finished Sai Apartments
    if (this.m4done && s.m5active === undefined && !this.m5active) {
      this.m5active = true;
      this.m5done = false;
      this.m5step = 0;
      this.bankGrp.visible = true;
    }
    if (this.m6pending && !this.m6active) {
      this.m6pending = false;
      this.m6active = true;
      this.m6done = false;
      this.m6step = 0;
      this.hotelGrp.visible = true;
    }
    // saves made before Hotel Surya existed: move straight on from a finished Nayapur Bank
    if (this.m5done && s.m6active === undefined && !this.m6active) {
      this.m6active = true;
      this.m6done = false;
      this.m6step = 0;
      this.hotelGrp.visible = true;
    }
    if (this.m7pending && !this.m7active) {
      this.m7pending = false;
      this.m7active = true;
      this.m7done = false;
      this.m7step = 0;
      this.dockGrp.visible = true;
    }
    // saves made before Dock Warehouse existed: move straight on from a finished Hotel Surya
    if (this.m6done && s.m7active === undefined && !this.m7active) {
      this.m7active = true;
      this.m7done = false;
      this.m7step = 0;
      this.dockGrp.visible = true;
    }
    if (this.m8pending && !this.m8active) {
      this.m8pending = false;
      this.m8active = true;
      this.m8done = false;
      this.m8step = 0;
      this.policeGrp.visible = true;
    }
    // saves made before Nayapur Police Post existed: move straight on from a finished Dock Warehouse
    if (this.m7done && s.m8active === undefined && !this.m8active) {
      this.m8active = true;
      this.m8done = false;
      this.m8step = 0;
      this.policeGrp.visible = true;
    }
    this.render();
  }

  // ---------- HUD tracker + ring marker ----------
  _renderList(steps, doneCount, cur) {
    this.objList.innerHTML = '';
    for (let i = 0; i < steps.length; i++) {
      const li = document.createElement('li');
      li.className = i < doneCount ? 'done' : i === cur ? 'cur' : '';
      li.textContent = `${i < doneCount ? '✓' : i === cur ? '▸' : '○'} ${steps[i].hi}`;
      const en = document.createElement('span');
      en.className = 'o-en';
      en.textContent = steps[i].en;
      li.appendChild(en);
      this.objList.appendChild(li);
    }
  }

  render() {
    if (this.m8active) {
      this.objKicker.textContent = 'मिशन · NAYAPUR POLICE POST';
      const doneCount = this.m8done ? STEPS8.length : this.m8step;
      const cur = this.m8done ? -1 : this.m8step;
      this._renderList(STEPS8, doneCount, cur);
      if (this.m8done) {
        this.objTitle.textContent = 'मिशन पूरा — Nayapur Police Post';
        this.objDist.textContent = this.clue8Hi;
        this._distTxt = this.clue8Hi;
      } else {
        this.objTitle.textContent = STEPS8[this.m8step].hi;
        this.objDist.textContent = '—';
        this._distTxt = '';
      }
      return;
    }
    if (this.m7active) {
      this.objKicker.textContent = 'मिशन · DOCK WAREHOUSE';
      const doneCount = this.m7done ? STEPS7.length : this.m7step;
      const cur = this.m7done ? -1 : this.m7step;
      this._renderList(STEPS7, doneCount, cur);
      if (this.m7done) {
        this.objTitle.textContent = 'मिशन पूरा — Dock Warehouse';
        this.objDist.textContent = this.clue7Hi;
        this._distTxt = this.clue7Hi;
      } else {
        this.objTitle.textContent = STEPS7[this.m7step].hi;
        this.objDist.textContent = '—';
        this._distTxt = '';
      }
      return;
    }
    if (this.m6active) {
      this.objKicker.textContent = 'मिशन · HOTEL SURYA';
      const doneCount = this.m6done ? STEPS6.length : this.m6step;
      const cur = this.m6done ? -1 : this.m6step;
      this._renderList(STEPS6, doneCount, cur);
      if (this.m6done) {
        this.objTitle.textContent = 'मिशन पूरा — Hotel Surya';
        this.objDist.textContent = this.clue6Hi;
        this._distTxt = this.clue6Hi;
      } else {
        this.objTitle.textContent = STEPS6[this.m6step].hi;
        this.objDist.textContent = '—';
        this._distTxt = '';
      }
      return;
    }
    if (this.m5active) {
      this.objKicker.textContent = 'मिशन · NAYAPUR BANK';
      const doneCount = this.m5done ? STEPS5.length : this.m5step;
      const cur = this.m5done ? -1 : this.m5step;
      this._renderList(STEPS5, doneCount, cur);
      if (this.m5done) {
        this.objTitle.textContent = 'मिशन पूरा — Nayapur Bank';
        this.objDist.textContent = this.clue5Hi;
        this._distTxt = this.clue5Hi;
      } else {
        this.objTitle.textContent = STEPS5[this.m5step].hi;
        this.objDist.textContent = '—';
        this._distTxt = '';
      }
      return;
    }
    if (this.m4active) {
      this.objKicker.textContent = 'मिशन · SAI APARTMENTS';
      const doneCount = this.m4done ? STEPS4.length : this.m4step;
      const cur = this.m4done ? -1 : this.m4step;
      this._renderList(STEPS4, doneCount, cur);
      if (this.m4done) {
        this.objTitle.textContent = 'मिशन पूरा — Sai Apartments';
        this.objDist.textContent = this.clue4Hi;
        this._distTxt = this.clue4Hi;
      } else {
        this.objTitle.textContent = STEPS4[this.m4step].hi;
        this.objDist.textContent = '—';
        this._distTxt = '';
      }
      return;
    }
    if (this.m3active) {
      this.objKicker.textContent = 'मिशन · WAREHOUSE LANE';
      const doneCount = this.m3done ? STEPS3.length : this.m3step;
      const cur = this.m3done ? -1 : this.m3step;
      this._renderList(STEPS3, doneCount, cur);
      if (this.m3done) {
        this.objTitle.textContent = 'मिशन पूरा — Warehouse Lane';
        this.objDist.textContent = this.clue3Hi;
        this._distTxt = this.clue3Hi;
      } else {
        this.objTitle.textContent = STEPS3[this.m3step].hi;
        this.objDist.textContent = '—';
        this._distTxt = '';
      }
      return;
    }
    if (this.m2active) {
      this.objKicker.textContent = 'मिशन · UNION OFFICE';
      const steps = this.branch === 0 ? STEPS2A : STEPS2B;
      const doneCount = this.m2done ? steps.length : this.m2step;
      const cur = this.m2done ? -1 : this.m2step;
      this._renderList(steps, doneCount, cur);
      if (this.m2done) {
        this.objTitle.textContent = 'मिशन पूरा — Union Office';
        this.objDist.textContent = this.clue2Hi;
        this._distTxt = this.clue2Hi;
      } else {
        this.objTitle.textContent = steps[this.m2step].hi;
        this.objDist.textContent = '—';
        this._distTxt = '';
      }
      return;
    }
    this.objKicker.textContent = 'मिशन · DO PARCHIYAN';
    const doneCount = this.done ? 4 : this.step;
    const cur = this.done ? -1 : this.step;
    this._renderList(STEPS, doneCount, cur);
    if (this.done) {
      this.objTitle.textContent = 'मिशन पूरा — Do Parchiyan';
      this.objDist.textContent = this.clueHi;
      this._distTxt = this.clueHi;
    } else {
      this.objTitle.textContent = STEPS[this.step].hi;
      this.objDist.textContent = '—';
      this._distTxt = '';
    }
  }

  // current objective spot for the city map (null when on the choice step or between missions)
  mapTarget() {
    if (this.m8active) {
      if (this.m8done) return null;
      return { x: POST.x, z: POST.z };
    }
    if (this.m7active) {
      if (this.m7done) return null;
      return { x: DOCK.x, z: DOCK.z };
    }
    if (this.m6active) {
      if (this.m6done) return null;
      return { x: HOTEL.x, z: HOTEL.z };
    }
    if (this.m5active) {
      if (this.m5done) return null;
      return { x: BANK.x, z: BANK.z };
    }
    if (this.m4active) {
      if (this.m4done) return null;
      return { x: SAI.x, z: SAI.z };
    }
    if (this.m3active) {
      if (this.m3done) return null;
      return { x: CONTACT.x, z: CONTACT.z };
    }
    if (this.m2active) {
      if (this.m2done) return null;
      const tg = this.branch === 0 ? UNION : NOTE_SPOT;
      return { x: tg.x, z: tg.z };
    }
    if (this.done || this.step > 2) return null;
    const tg = TARGETS[this.step];
    return { x: tg.px, z: tg.pz };
  }

  update(dt, player) {
    const ring = this.ring;
    let act = null;
    if (this.m8active) {
      if (!this.m8done) {
        act = { rx: POST_RING.rx, ry: POST_RING.ry, rz: POST_RING.rz, px: POST.x, pz: POST.z };
        if (this.m8step === 0 && this._d(POST, player.x, player.z) < 2.6) {
          this.m8step = 1;
          this.render();
        }
      }
    } else if (this.m7active) {
      if (!this.m7done) {
        act = { rx: DOCK_RING.rx, ry: DOCK_RING.ry, rz: DOCK_RING.rz, px: DOCK.x, pz: DOCK.z };
        if (this.m7step === 0 && this._d(DOCK, player.x, player.z) < 2.6) {
          this.m7step = 1;
          this.render();
        }
      }
    } else if (this.m6active) {
      if (!this.m6done) {
        act = { rx: HOTEL_RING.rx, ry: HOTEL_RING.ry, rz: HOTEL_RING.rz, px: HOTEL.x, pz: HOTEL.z };
        if (this.m6step === 0 && this._d(HOTEL, player.x, player.z) < 2.6) {
          this.m6step = 1;
          this.render();
        }
      }
    } else if (this.m5active) {
      if (!this.m5done) {
        act = { rx: BANK_RING.rx, ry: BANK_RING.ry, rz: BANK_RING.rz, px: BANK.x, pz: BANK.z };
        if (this.m5step === 0 && this._d(BANK, player.x, player.z) < 2.6) {
          this.m5step = 1;
          this.render();
        }
      }
    } else if (this.m4active) {
      if (!this.m4done) {
        act = { rx: SAI_RING.rx, ry: SAI_RING.ry, rz: SAI_RING.rz, px: SAI.x, pz: SAI.z };
        if (this.m4step === 0 && this._d(SAI, player.x, player.z) < 2.6) {
          this.m4step = 1;
          this.render();
        }
      }
    } else if (this.m3active) {
      if (!this.m3done) {
        act = { rx: WAREHOUSE_RING.rx, ry: WAREHOUSE_RING.ry, rz: WAREHOUSE_RING.rz, px: CONTACT.x, pz: CONTACT.z };
        if (this.m3step === 0 && this._d(CONTACT, player.x, player.z) < 2.6) {
          this.m3step = 1;
          this.render();
        }
      }
    } else if (this.m2active) {
      if (!this.m2done) {
        const tg = this.branch === 0 ? UNION : NOTE_SPOT;
        act = { rx: tg.rx, ry: tg.ry, rz: tg.rz, px: tg.x, pz: tg.z };
        if (this.m2step === 0 && this._d(tg, player.x, player.z) < 2.6) {
          this.m2step = 1;
          this.render();
        }
      }
    } else if (!this.done && this.step <= 2) {
      const tg = TARGETS[this.step];
      act = { rx: tg.rx, ry: tg.ry, rz: tg.rz, px: tg.px, pz: tg.pz };
    }
    if (act) {
      ring.visible = true;
      ring.position.set(act.rx, act.ry, act.rz);
      ring.material.color.set('#f2a03d');
      ring.scale.setScalar(1 + Math.sin(performance.now() / 1000 * 3.2) * 0.06);
      const txt = `${Math.hypot(act.px - player.x, act.pz - player.z).toFixed(0)} m दूर`;
      if (txt !== this._distTxt) {
        this._distTxt = txt;
        this.objDist.textContent = txt;
      }
    } else {
      ring.visible = false;
    }
  }
}
