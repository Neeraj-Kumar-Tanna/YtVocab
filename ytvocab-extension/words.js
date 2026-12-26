// YtVocab — Common word filter, instant offline definitions & difficulty scorer
(function () {
  "use strict";

  // High-frequency everyday words that should NEVER trigger the popup
  const COMMON_WORDS = new Set([
    // Function words, pronouns, common verbs, adjectives, adverbs, everyday nouns
    "about","above","across","action","actual","actually","added","adding","address",
    "affect","after","again","against","agree","ahead","almost","alone","along",
    "already","alright","always","amazing","among","amount","animal","another",
    "answer","anyone","anything","anyway","anywhere","appear","applied","apply",
    "around","arrive","article","artist","asking","aspect","assume","attack",
    "attempt","attend","author","average","avoid","aware","awesome","awful",
    "backed","background","badly","balance","based","basic","basically","basis",
    "battle","beautiful","became","because","become","becomes","becoming","before",
    "began","begin","beginning","begins","behind","being","belief","believe",
    "belong","below","benefit","beside","better","between","beyond","bigger",
    "biggest","billion","birthday","black","blood","board","books","bottom",
    "bought","branch","brand","break","breaking","breath","bridge","bright",
    "bring","bringing","brings","broken","brother","brought","brown","budget",
    "build","building","built","bunch","burden","business","button","buying",
    "called","calling","camera","campaign","cannot","capital","career","careful",
    "carefully","carry","cases","catch","caught","cause","caused","center",
    "central","century","certain","certainly","chain","chair","challenge",
    "chance","change","changed","changes","changing","channel","chapter","character",
    "charge","check","checking","choice","choose","chose","chosen","church",
    "circle","cities","citizen","claim","class","clean","clear","clearly",
    "click","client","close","closed","closer","closest","clothes","cloud",
    "coach","coffee","collect","college","color","colors","column","combined",
    "comes","comfortable","coming","comment","comments","common","commonly",
    "community","company","compare","compared","complete","completely","computer",
    "concern","condition","conditions","conference","confirm","connect","connected",
    "consider","considered","contact","contain","content","continue","control",
    "conversation","coolest","corner","correct","costing","could","couldnt",
    "council","count","country","couple","course","cover","covered","create",
    "created","creating","creative","credit","crime","crisis","cross","crowd",
    "culture","current","currently","custom","customer","daily","damage","dance",
    "danger","darker","daughter","death","debate","decade","decide","decided",
    "decision","deeper","deeply","default","defense","define","definitely","degree",
    "deliver","demand","department","depend","depends","describe","described",
    "design","designed","detail","details","develop","developed","device",
    "didn't","didnt","difference","different","difficult","dinner","direct",
    "direction","directly","director","discuss","disease","display","distance",
    "divide","doctor","document","doesn't","doesnt","doing","dollar","dollars",
    "domain","double","doubt","download","dozen","dream","dress","drink",
    "drive","driven","driver","driving","dropped","during","earlier","earliest",
    "early","earth","easier","easily","eastern","eating","economy","editing",
    "edition","editor","education","effect","effective","effort","eight","either",
    "election","element","eleven","email","empty","ended","energy","engine",
    "enjoy","enough","enter","entire","entirely","entry","environment","equal",
    "error","escape","especially","essential","estate","europe","evening","event",
    "events","eventually","every","everybody","everyday","everyone","everything",
    "everywhere","evidence","exact","exactly","example","except","exciting",
    "exist","exists","expect","expected","experience","expert","explain","explained",
    "express","extra","extreme","facing","factor","failed","failure","fairly",
    "false","family","famous","faster","father","fault","favor","favorite",
    "feature","features","federal","feeling","feels","fellow","female","fewer",
    "field","fifteen","fifty","fight","fighting","figure","figured","final",
    "finally","finance","financial","finding","finds","finger","finish","finished",
    "first","fixed","floor","focus","focused","follow","followed","following",
    "follows","force","forced","foreign","forest","forever","forget","forgot",
    "format","former","forward","found","fourth","frame","freedom","fresh",
    "friend","friendly","friends","front","fruit","fully","funny","further",
    "future","gained","games","garden","gather","general","generally","generation",
    "getting","given","gives","giving","glass","global","going","golden",
    "google","gotten","government","grade","grand","grant","grass","great",
    "greater","greatest","greatly","green","ground","group","groups","growing",
    "growth","guard","guess","guest","guide","guilty","habits","handle",
    "happen","happened","happening","happens","happier","happy","harder","hardly",
    "having","headed","header","health","healthy","heard","hearing","heart",
    "heavy","height","hello","helped","helpful","helping","herself","hidden",
    "higher","highest","highly","himself","history","hobby","holding","holiday",
    "honest","honestly","hopefully","horse","hospital","hotel","hours","house",
    "however","human","hundred","hungry","husband","ideas","image","images",
    "imagine","impact","important","impossible","improve","improved","include",
    "included","includes","including","income","increase","increased","indeed",
    "index","indicate","industry","inform","information","inside","install",
    "instance","instead","interest","interested","interesting","internal",
    "internet","interview","introduce","invest","invite","involve","involved",
    "island","issue","issues","itself","joined","joining","journey","judge",
    "justice","keeping","keeps","killed","killing","kinds","kitchen","knowing",
    "knowledge","known","knows","label","labor","larger","largest","later",
    "latest","laugh","launch","layer","leader","leading","learn","learned",
    "learning","least","leave","leaving","legal","length","lesson","letter",
    "level","levels","library","license","likely","limit","limited","lines",
    "listen","literally","little","lived","lives","living","local","locate",
    "location","longer","looked","looking","looks","loose","losing","loved",
    "lover","loves","lower","lucky","lunch","machine","magazine","magic",
    "mainly","maintain","major","majority","maker","makers","makes","making",
    "manage","manager","manner","march","market","marketing","marriage","married",
    "master","match","material","matter","matters","maybe","meaning","means",
    "meant","measure","media","medical","medium","meeting","member","members",
    "memory","mental","mention","mentioned","message","metal","method","middle",
    "might","million","minds","minor","minute","minutes","mirror","missed",
    "missing","mission","mistake","mobile","model","models","modern","moment",
    "money","month","months","morning","mostly","mother","motion","motor",
    "mount","mountain","mouse","mouth","moved","movement","moves","movie",
    "movies","moving","multiple","music","myself","named","names","nation",
    "national","native","natural","naturally","nature","nearby","nearly","necessary",
    "needed","needs","negative","neighbor","neither","network","never","newer",
    "newest","newly","night","nobody","normal","normally","north","noted",
    "notes","nothing","notice","novel","number","numbers","object","obvious",
    "obviously","occur","offer","office","officer","official","often","older",
    "oldest","online","opened","opening","operate","opinion","option","options",
    "orange","order","ordered","ordinary","original","other","others","otherwise",
    "ought","outside","overall","owner","package","pages","paint","painting",
    "panel","paper","parent","parents","parking","partly","partner","party",
    "passed","passing","passion","patient","pattern","paying","payment","peace",
    "people","percent","perfect","perfectly","perform","perhaps","period",
    "permit","person","personal","phone","photo","photos","physical","picking",
    "picture","piece","pieces","place","placed","places","plain","planet",
    "planned","planning","plans","plant","plastic","plate","platform","played",
    "player","players","playing","plays","please","plenty","pocket","point",
    "pointed","points","police","policy","popular","portion","position","positive",
    "possible","possibly","poster","potential","pound","power","powerful",
    "practice","prefer","prepare","present","press","pressure","pretty","prevent",
    "previous","price","pride","primary","prince","print","prior","private",
    "prize","probably","problem","problems","process","produce","product",
    "products","profile","profit","program","progress","project","promise",
    "promote","proper","properly","property","protect","proud","prove","provide",
    "provided","public","publish","pulled","purchase","purpose","pushed","putting",
    "quality","quarter","question","questions","quick","quickly","quiet","quite",
    "radio","raise","raised","random","range","rapid","rarely","rather","rating",
    "reach","reached","react","reader","reading","ready","realize","really",
    "reason","reasons","receive","recent","recently","record","recorded","reduce",
    "refer","reflect","reform","region","regular","reject","relate","related",
    "release","relief","remain","remember","remind","remove","render","repair",
    "repeat","replace","reply","report","request","require","research","resist",
    "respect","respond","response","result","results","retail","retain","return",
    "reveal","review","reward","right","river","roads","robot","rough","round",
    "route","royal","rules","running","safety","salary","sales","sample","saved",
    "saving","saying","scale","scene","school","science","score","screen",
    "script","scroll","search","season","second","secret","section","sector",
    "secure","security","seeing","seeking","seemed","seems","select","seller",
    "sending","senior","sense","sensitive","sentence","separate","series","serious",
    "seriously","serve","server","service","session","setting","settings","settle",
    "seven","several","shadow","shake","shall","shape","share","shared","sharing",
    "sharp","sheet","shift","shine","shirt","shock","shoot","short","should",
    "shoulder","shout","showed","shower","showing","shown","shows","sides",
    "sight","signal","signed","silent","silver","similar","simple","simply",
    "since","single","sister","sitting","situation","sixth","sizes","skill",
    "skills","sleep","slide","slight","slightly","slowly","small","smaller",
    "smart","smile","smoke","smooth","social","society","software","solid",
    "solution","solve","somebody","somehow","someone","something","sometimes",
    "somewhat","somewhere","songs","sorry","sorted","sound","sounds","source",
    "south","space","speak","speaker","speaking","special","specific","speech",
    "speed","spend","spending","spent","spirit","split","spoke","sport","sports",
    "spread","spring","square","stable","staff","stage","stand","standard",
    "standing","stars","start","started","starting","starts","state","stated",
    "statement","states","station","status","staying","steady","steam","steel",
    "steps","stick","still","stock","stone","stood","stopped","store","stories",
    "storm","story","straight","strange","strategy","stream","street","strength",
    "stress","stretch","strict","strike","string","strong","strongly","struck",
    "student","students","studied","studies","studio","study","stuff","stupid",
    "style","subject","submit","subscribe","success","successful","sudden",
    "suddenly","suffer","sugar","suggest","summer","sunday","super","supply",
    "support","suppose","supposed","surely","surface","surprise","survive",
    "sweet","switch","symbol","system","systems","table","tables","tablet",
    "taken","takes","taking","talent","talked","talking","talks","target",
    "taste","teach","teacher","teaching","teams","tears","technical","technology",
    "teeth","telling","tells","temple","tends","terms","terrible","tested",
    "testing","tests","thank","thanks","their","theirs","theme","themselves",
    "theory","there","therefore","these","thick","thing","things","think",
    "thinking","thinks","third","thirty","those","though","thought","thoughts",
    "thousand","threat","three","through","throughout","throw","ticket","tight",
    "times","timing","tired","title","today","together","tomorrow","tonight",
    "tools","tooth","topic","topics","total","totally","touch","tough","toward",
    "towards","tower","track","trade","traffic","train","training","travel",
    "treat","treated","trend","trial","trick","tried","tries","trouble","truck",
    "truly","trust","truth","trying","turned","turning","turns","twelve",
    "twenty","twice","types","typical","unable","uncle","under","understand",
    "unfortunately","union","unique","united","units","universal","universe",
    "unknown","unless","unlike","unlock","until","unusual","update","upload",
    "upper","urban","useful","users","using","usual","usually","valley","value",
    "values","variety","various","version","versus","victim","video","videos",
    "viewer","viewers","views","village","violence","virtual","virus","visible",
    "vision","visit","visual","voice","voices","volume","voting","waiting",
    "walking","walls","wanted","wanting","wants","warming","warning","waste",
    "watch","watched","watching","water","wealth","weapon","wearing","weather",
    "website","wedding","weekend","weeks","weight","welcome","western","whatever",
    "wheel","where","whether","which","while","white","whole","whose","widely",
    "wider","widget","width","willing","window","windows","winner","winter",
    "within","without","woman","women","wonder","wonderful","wooden","words",
    "worked","worker","workers","working","works","world","worried","worry",
    "worse","worst","worth","would","wouldnt","write","writer","writing",
    "written","wrong","wrote","years","yellow","yesterday","young","yourself",
    "youtube","youtuber"
  ]);

  // Instant built-in dictionary for popular advanced/academic/tech YouTube words
  const LOCAL_DICTIONARY = {
    ubiquitous: { pos: "adjective", phonetic: "/juːˈbɪkwɪtəs/", def: "Present, appearing, or found everywhere.", example: "Smartphones have become ubiquitous in modern life." },
    ephemeral: { pos: "adjective", phonetic: "/ɪˈfɛmərəl/", def: "Lasting for a very short time.", example: "Trends on social media are often ephemeral." },
    pragmatic: { pos: "adjective", phonetic: "/præɡˈmætɪk/", def: "Dealing with things sensibly and realistically rather than theoretically.", example: "We need a pragmatic solution to this problem." },
    paradigm: { pos: "noun", phonetic: "/ˈpærədaɪm/", def: "A typical example, pattern, or underlying model of something.", example: "This discovery caused a major paradigm shift." },
    exacerbate: { pos: "verb", phonetic: "/ɪɡˈzæsərbeɪt/", def: "To make a problem, bad situation, or negative feeling worse.", example: "Lack of sleep can exacerbate stress." },
    mitigate: { pos: "verb", phonetic: "/ˈmɪtɪɡeɪt/", def: "To make something less severe, serious, or painful.", example: "Planting trees helps mitigate climate change." },
    nuanced: { pos: "adjective", phonetic: "/ˈnjuːɑːnst/", def: "Showing subtle shades of meaning, detail, or expression.", example: "She gave a nuanced analysis of the issue." },
    caveat: { pos: "noun", phonetic: "/ˈkæviæt/", def: "A warning or condition to keep in mind before accepting something.", example: "There is one important caveat to this study." },
    unprecedented: { pos: "adjective", phonetic: "/ʌnˈprɛsɪdɛntɪd/", def: "Never done or known before.", example: "The app saw unprecedented growth this year." },
    juxtapose: { pos: "verb", phonetic: "/ˌdʒʌkstəˈpoʊz/", def: "To place two things close together for contrasting effect.", example: "The film juxtaposes wealth with poverty." },
    ambiguous: { pos: "adjective", phonetic: "/æmˈbɪɡjuəs/", def: "Open to more than one interpretation; unclear.", example: "The wording of the rule was ambiguous." },
    eloquent: { pos: "adjective", phonetic: "/ˈɛləkwənt/", def: "Fluent, persuasive, and expressive in speaking or writing.", example: "He delivered an eloquent speech." },
    resilient: { pos: "adjective", phonetic: "/rɪˈzɪljənt/", def: "Able to recover quickly from difficulties or setbacks.", example: "Small businesses proved remarkably resilient." },
    catalyst: { pos: "noun", phonetic: "/ˈkætəlɪst/", def: "Something that triggers or accelerates a change or event.", example: "The invention was a catalyst for the industry." },
    dichotomy: { pos: "noun", phonetic: "/daɪˈkɒtəmi/", def: "A sharp division or contrast between two opposite things.", example: "There is a clear dichotomy between theory and practice." },
    quintessential: { pos: "adjective", phonetic: "/ˌkwɪntɪˈsɛnʃəl/", def: "Representing the most perfect or typical example of something.", example: "He is the quintessential problem solver." },
    lucrative: { pos: "adjective", phonetic: "/ˈluːkrətɪv/", def: "Producing a great deal of profit.", example: "Software consulting can be very lucrative." },
    meticulous: { pos: "adjective", phonetic: "/məˈtɪkjʊləs/", def: "Showing great attention to detail; very careful and precise.", example: "The artist is meticulous about lighting." },
    volatile: { pos: "adjective", phonetic: "/ˈvɒlətaɪl/", def: "Liable to change rapidly and unpredictably, especially for the worse.", example: "Cryptocurrency markets can be extremely volatile." },
    tangible: { pos: "adjective", phonetic: "/ˈtændʒəbəl/", def: "Clear, real, and able to be touched or measured.", example: "We finally see tangible results from the project." },
    alleviate: { pos: "verb", phonetic: "/əˈliːvieɪt/", def: "To make suffering, pain, or a problem less severe.", example: "Short breaks help alleviate eye strain." },
    arbitrarily: { pos: "adverb", phonetic: "/ˌɑːrbɪˈtrɛrɪli/", def: "Based on random choice or personal whim rather than reason.", example: "The rules were not chosen arbitrarily." },
    autonomous: { pos: "adjective", phonetic: "/ɔːˈtɒnəməs/", def: "Acting independently or having the freedom to do so.", example: "Autonomous vehicles rely on sensors and AI." },
    benevolent: { pos: "adjective", phonetic: "/bəˈnɛvələnt/", def: "Well-meaning, kind, and charitable.", example: "A benevolent mentor guided her early career." },
    clandestine: { pos: "adjective", phonetic: "/klænˈdɛstɪn/", def: "Kept secret or done secretly.", example: "They held a clandestine meeting overnight." },
    cohesive: { pos: "adjective", phonetic: "/koʊˈhiːsɪv/", def: "Forming a united, well-integrated whole.", example: "The team built a cohesive product strategy." },
    complacent: { pos: "adjective", phonetic: "/kəmˈpleɪsənt/", def: "Overly satisfied with oneself and unaware of potential dangers.", example: "Success can make companies complacent." },
    conundrum: { pos: "noun", phonetic: "/kəˈnʌndrəm/", def: "A confusing and difficult problem or question.", example: "This creates an ethical conundrum for developers." },
    corroborate: { pos: "verb", phonetic: "/kəˈrɒbəreɪt/", def: "To confirm or give support to a statement or theory.", example: "Independent tests corroborate the findings." },
    culminate: { pos: "verb", phonetic: "/ˈkʌlmɪneɪt/", def: "To reach a climax or point of highest development.", example: "Years of research culminated in a breakthrough." },
    deteriorate: { pos: "verb", phonetic: "/dɪˈtɪəriəreɪt/", def: "To become progressively worse.", example: "Battery health tends to deteriorate over time." },
    discrepancy: { pos: "noun", phonetic: "/dɪsˈkrɛpənsi/", def: "A lack of agreement or a surprising difference between facts.", example: "There is a discrepancy between the two reports." },
    disseminate: { pos: "verb", phonetic: "/dɪˈsɛmɪneɪt/", def: "To spread information, ideas, or knowledge widely.", example: "The internet helps disseminate research quickly." },
    eccentric: { pos: "adjective", phonetic: "/ɪkˈsɛntrɪk/", def: "Unconventional and slightly strange.", example: "The inventor had an eccentric daily routine." },
    empathy: { pos: "noun", phonetic: "/ˈɛmpəθi/", def: "The ability to understand and share the feelings of another.", example: "Good design starts with empathy for users." },
    enigmatic: { pos: "adjective", phonetic: "/ˌɛnɪɡˈmætɪk/", def: "Difficult to interpret or understand; mysterious.", example: "The painting shows an enigmatic smile." },
    equilibrium: { pos: "noun", phonetic: "/ˌiːkwɪˈlɪbriəm/", def: "A state in which opposing forces or influences are balanced.", example: "Supply and demand move toward equilibrium." },
    erratic: { pos: "adjective", phonetic: "/ɪˈrætɪk/", def: "Not even or regular in pattern or movement; unpredictable.", example: "The sensor produced erratic readings." },
    facilitate: { pos: "verb", phonetic: "/fəˈsɪlɪteɪt/", def: "To make an action or process easier.", example: "Clear documentation facilitates onboarding." },
    fluctuate: { pos: "verb", phonetic: "/ˈflʌktʃueɪt/", def: "To rise and fall irregularly in number or amount.", example: "Prices fluctuate depending on demand." },
    formidable: { pos: "adjective", phonetic: "/ˈfɔːrmɪdəbəl/", def: "Inspiring fear or respect by being impressively large, powerful, or capable.", example: "They face a formidable competitor." },
    frugal: { pos: "adjective", phonetic: "/ˈfruːɡəl/", def: "Careful and economical with money or resources.", example: "A frugal lifestyle helped them save quickly." },
    gregarious: { pos: "adjective", phonetic: "/ɡrɪˈɡɛəriəs/", def: "Fond of company; sociable.", example: "She has a warm, gregarious personality." },
    hierarchy: { pos: "noun", phonetic: "/ˈhaɪərɑːrki/", def: "A system in which people or things are ranked by status or authority.", example: "Visual hierarchy guides the reader's eye." },
    hypothetical: { pos: "adjective", phonetic: "/ˌhaɪpəˈθɛtɪkəl/", def: "Based on an imagined situation rather than actual fact.", example: "Let's consider a hypothetical scenario." },
    imminent: { pos: "adjective", phonetic: "/ˈɪmɪnənt/", def: "About to happen very soon.", example: "The software release is imminent." },
    imperative: { pos: "adjective", phonetic: "/ɪmˈpɛrətɪv/", def: "Of vital importance; crucial.", example: "Testing backups is imperative for safety." },
    implicit: { pos: "adjective", phonetic: "/ɪmˈplɪsɪt/", def: "Suggested or understood without being directly stated.", example: "There was an implicit agreement between them." },
    inadvertently: { pos: "adverb", phonetic: "/ˌɪnədˈvɜːrtəntli/", def: "Without intention; accidentally.", example: "He inadvertently deleted the wrong file." },
    incentive: { pos: "noun", phonetic: "/ɪnˈsɛntɪv/", def: "A thing that motivates or encourages someone to do something.", example: "Discounts create an incentive to buy early." },
    inevitable: { pos: "adjective", phonetic: "/ɪnˈɛvɪtəbəl/", def: "Certain to happen; unavoidable.", example: "Change is inevitable in technology." },
    inherent: { pos: "adjective", phonetic: "/ɪnˈhɪərənt/", def: "Existing as a natural, permanent, or essential part of something.", example: "Every investment carries inherent risk." },
    innate: { pos: "adjective", phonetic: "/ɪˈneɪt/", def: "Inborn or natural rather than learned.", example: "Humans have an innate curiosity." },
    intricate: { pos: "adjective", phonetic: "/ˈɪntrɪkət/", def: "Very complicated or detailed.", example: "The watch has an intricate mechanical design." },
    intuitive: { pos: "adjective", phonetic: "/ɪnˈtjuːɪtɪv/", def: "Easy to understand or use without conscious reasoning.", example: "The new interface feels very intuitive." },
    ironic: { pos: "adjective", phonetic: "/aɪˈrɒnɪk/", def: "Happening in a way contrary to what is expected.", example: "It is ironic that the fire station burned down." },
    lethargic: { pos: "adjective", phonetic: "/ləˈθɑːrdʒɪk/", def: "Affected by sluggishness and lack of energy.", example: "Heavy meals can make you feel lethargic." },
    mediocre: { pos: "adjective", phonetic: "/ˌmiːdiˈoʊkər/", def: "Of only average or ordinary quality; not very good.", example: "The sequel received mediocre reviews." },
    monotonous: { pos: "adjective", phonetic: "/məˈnɒtənəs/", def: "Dull, tedious, and repetitious; lacking variety.", example: "Automation eliminates monotonous tasks." },
    nostalgia: { pos: "noun", phonetic: "/nɒˈstældʒə/", def: "A sentimental longing for the past.", example: "Old video games trigger strong nostalgia." },
    obsolete: { pos: "adjective", phonetic: "/ˈɒbsəliːt/", def: "No longer produced or used; out of date.", example: "Floppy disks are now obsolete." },
    omnipresent: { pos: "adjective", phonetic: "/ˌɒmnɪˈprɛzənt/", def: "Widely or constantly encountered; present everywhere.", example: "Ads are omnipresent on free websites." },
    optimize: { pos: "verb", phonetic: "/ˈɒptɪmaɪz/", def: "To make the best or most effective use of a system or resource.", example: "We should optimize the images for speed." },
    paradox: { pos: "noun", phonetic: "/ˈpærədɒks/", def: "A seemingly contradictory statement that may nonetheless be true.", example: "The paradox of choice can slow decisions." },
    perpetuate: { pos: "verb", phonetic: "/pərˈpɛtʃueɪt/", def: "To make something continue indefinitely.", example: "Sharing rumors helps perpetuate misinformation." },
    phenomenon: { pos: "noun", phonetic: "/fəˈnɒmɪnən/", def: "A remarkable or observable fact, event, or trend.", example: "Short-form video became a global phenomenon." },
    plausible: { pos: "adjective", phonetic: "/ˈplɔːzəbəl/", def: "Seeming reasonable, believable, or probable.", example: "That sounds like a plausible explanation." },
    precedent: { pos: "noun", phonetic: "/ˈprɛsɪdənt/", def: "An earlier event or action used as an example or guide.", example: "The court ruling set a new precedent." },
    profound: { pos: "adjective", phonetic: "/prəˈfaʊnd/", def: "Very great, intense, or showing deep insight.", example: "The book had a profound impact on him." },
    proliferation: { pos: "noun", phonetic: "/prəˌlɪfəˈreɪʃən/", def: "Rapid increase in numbers or spread.", example: "There has been a proliferation of AI tools." },
    redundancy: { pos: "noun", phonetic: "/rɪˈdʌndənsi/", def: "Duplication or extra capacity included as a safeguard against failure.", example: "Servers use redundancy to stay online." },
    repercussion: { pos: "noun", phonetic: "/ˌriːpərˈkʌʃən/", def: "An unintended consequence of an action or event.", example: "Poor planning can have lasting repercussions." },
    rhetoric: { pos: "noun", phonetic: "/ˈrɛtərɪk/", def: "The art of persuasive speaking or writing.", example: "Look past the rhetoric to examine the facts." },
    scrutiny: { pos: "noun", phonetic: "/ˈskruːtɪni/", def: "Critical observation or very close examination.", example: "The policy came under intense public scrutiny." },
    serendipity: { pos: "noun", phonetic: "/ˌsɛrənˈdɪpɪti/", def: "Finding something good or valuable by chance.", example: "Meeting my co-founder was pure serendipity." },
    skeptical: { pos: "adjective", phonetic: "/ˈskɛptɪkəl/", def: "Not easily convinced; having doubts or reservations.", example: "Experts remain skeptical of the bold claim." },
    spontaneous: { pos: "adjective", phonetic: "/spɒnˈteɪniəs/", def: "Happening naturally on impulse without planning.", example: "They took a spontaneous weekend trip." },
    stagnant: { pos: "adjective", phonetic: "/ˈstæɡnənt/", def: "Showing no activity, growth, or progress.", example: "Sales remained stagnant for two quarters." },
    subtle: { pos: "adjective", phonetic: "/ˈsʌtəl/", def: "So delicate or understated that it is easy to miss.", example: "There is a subtle difference between the two colors." },
    superficial: { pos: "adjective", phonetic: "/ˌsuːpərˈfɪʃəl/", def: "Existing or occurring only at the surface; not deep.", example: "The article gave a superficial overview." },
    sustainable: { pos: "adjective", phonetic: "/səˈsteɪnəbəl/", def: "Able to be maintained over the long term without depleting resources.", example: "Consistent pace is more sustainable than burnout." },
    synthesis: { pos: "noun", phonetic: "/ˈsɪnθəsɪs/", def: "The combination of ideas or components to form a connected whole.", example: "The talk was a synthesis of art and engineering." },
    tenacious: { pos: "adjective", phonetic: "/təˈneɪʃəs/", def: "Tending to keep a firm hold; determined and persistent.", example: "Tenacious learners make steady progress." },
    threshold: { pos: "noun", phonetic: "/ˈθrɛʃhoʊld/", def: "The level or point at which something starts or changes.", example: "The signal passed the minimum threshold." },
    transient: { pos: "adjective", phonetic: "/ˈtrænʃənt/", def: "Lasting only for a short time; temporary.", example: "Network glitches are usually transient." },
    transparent: { pos: "adjective", phonetic: "/trænsˈpærənt/", def: "Open, honest, and easy to perceive or understand.", example: "Users appreciate transparent pricing." },
    trajectory: { pos: "noun", phonetic: "/trəˈdʒɛktəri/", def: "The path or direction followed by a moving object or trend.", example: "The company is on an upward trajectory." },
    unanimous: { pos: "adjective", phonetic: "/juːˈnænɪməs/", def: "Fully in agreement with no opposition.", example: "The committee reached a unanimous decision." },
    undermine: { pos: "verb", phonetic: "/ˌʌndərˈmaɪn/", def: "To gradually weaken or damage something.", example: "Broken promises undermine trust." },
    versatile: { pos: "adjective", phonetic: "/ˈvɜːrsətaɪl/", def: "Able to adapt to many different functions or activities.", example: "Python is a remarkably versatile language." }
  };

  // Academic / complex suffixes boost a word's difficulty score
  const COMPLEX_SUFFIXES = [
    "tion", "sion", "ment", "ness", "ity", "ance", "ence", "ous", "ious",
    "eous", "ible", "able", "ive", "ary", "ory", "ize", "ise", "ate", "ify",
    "ism", "ist", "ology", "graphy", "pathy", "phobia", "cracy"
  ];

  // Clean token into lowercase alphabetic word
  function normalizeWord(raw) {
    return raw.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, "");
  }

  // Approximate English syllable count
  function countSyllables(word) {
    if (word.length <= 3) return 1;
    let w = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
    w = w.replace(/^y/, "");
    const matches = w.match(/[aeiouy]{1,2}/g);
    return matches ? matches.length : 1;
  }

  /**
   * Returns true if `word` looks difficult enough for the selected level.
   * level: "easy" (more words), "medium" (balanced default), "hard" (only very complex words)
   */
  function isDifficultWord(rawToken, level = "medium") {
    // Skip ALL-CAPS acronyms (e.g. NASA, HTML) or words with digits/internal punctuation
    if (!rawToken || rawToken.length < 6) return false;
    if (/^[A-Z]{2,}$/.test(rawToken)) return false;
    if (/\d/.test(rawToken)) return false;

    const word = normalizeWord(rawToken);
    if (!word || !/^[a-z]+$/.test(word)) return false;
    if (COMMON_WORDS.has(word)) return false;

    // Simple plural / -ed / -ing check against common words
    if (word.endsWith("s") && COMMON_WORDS.has(word.slice(0, -1))) return false;
    if (word.endsWith("es") && COMMON_WORDS.has(word.slice(0, -2))) return false;
    if (word.endsWith("ed") && (COMMON_WORDS.has(word.slice(0, -2)) || COMMON_WORDS.has(word.slice(0, -1)))) return false;
    if (word.endsWith("ing") && (COMMON_WORDS.has(word.slice(0, -3)) || COMMON_WORDS.has(word.slice(0, -3) + "e"))) return false;
    if (word.endsWith("ly") && COMMON_WORDS.has(word.slice(0, -2))) return false;

    // Always treat curated local dictionary words as worth showing
    if (LOCAL_DICTIONARY[word]) {
      if (level === "hard" && word.length < 8 && countSyllables(word) < 3) return false;
      return true;
    }

    const syllables = countSyllables(word);
    const hasComplexSuffix = COMPLEX_SUFFIXES.some((s) => word.endsWith(s) && word.length > s.length + 2);

    // Heuristic scoring
    let score = 0;
    if (word.length >= 11) score += 3;
    else if (word.length >= 9) score += 2;
    else if (word.length >= 7) score += 1;

    if (syllables >= 4) score += 3;
    else if (syllables >= 3) score += 1;

    if (hasComplexSuffix) score += 1;

    // Threshold by user setting
    if (level === "easy") return word.length >= 6 && (score >= 1 || syllables >= 2);
    if (level === "hard") return word.length >= 9 && score >= 4;
    // "medium" (default)
    return word.length >= 7 && score >= 2;
  }

  window.YtVocabWords = {
    COMMON_WORDS,
    LOCAL_DICTIONARY,
    normalizeWord,
    countSyllables,
    isDifficultWord
  };
})();
