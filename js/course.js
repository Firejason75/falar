/* Falar — European Portuguese course content (Portugal, not Brazil).
   Item: [portuguese, english, { hint, note, br, alt }]
   hint = rough English-friendly pronunciation
   br   = what Brazilians (and Duolingo) say instead
   alt  = other accepted answers when typing
   Lety can correct any item from inside the app (Lety mode). */
window.COURSE = [
  {
    id: "sons", icon: "🔊", title: "Sounds of Portugal", pt: "Os sons",
    tips: [
      "Portugal swallows unstressed vowels. \"telefone\" sounds like \"tle-FON\". Brazil pronounces every vowel, Portugal doesn't. This is the #1 reason Duolingo audio sounds different from Lety.",
      "\"s\" at the end of a word, or before a consonant, sounds like \"sh\": dois = \"doysh\", três = \"tresh\", estás = \"shtash\". Before a voiced sound (b, d, g, l, m, n, v) it becomes \"zh\": Lisboa = \"leezh-BOH-uh\".",
      "A final \"o\" sounds like \"oo\" (obrigado = \"oh-bree-GAH-doo\"). A final \"e\" almost disappears (noite = \"noyt\").",
      "ão, ãe, im, om, em are nasal: let the sound go through your nose, and don't pronounce an \"n\" or \"m\" at the end.",
      "lh = \"ly\" like in million (filho). nh = \"ny\" like Spanish ñ (vinho). ch = \"sh\". j = the \"s\" in measure. ç = \"s\".",
      "r at the start of a word, and rr, is throaty like a French r. A single r between vowels is a quick tap, like the tt in American \"butter\"."
    ],
    lessons: [
      { title: "Vowels that vanish", items: [
        ["Olá", "Hello", { hint: "oh-LAH" }],
        ["obrigado", "thank you (said by a man)", { hint: "oh-bree-GAH-doo", note: "Men say obrigado, women say obrigada. So you say obrigado, Lety says obrigada." }],
        ["telefone", "telephone", { hint: "tle-FON", note: "Listen to how the first two e's almost disappear. That's European Portuguese." }],
        ["pequeno", "small", { hint: "pke-noo" }],
        ["café", "coffee", { hint: "kah-FEH" }],
        ["Portugal", "Portugal", { hint: "poor-too-GAHL" }]
      ]},
      { title: "The \"sh\" sound", items: [
        ["dois", "two", { hint: "doysh" }],
        ["três", "three", { hint: "tresh" }],
        ["Lisboa", "Lisbon", { hint: "leezh-BOH-uh", note: "s before b becomes a soft \"zh\"." }],
        ["bom dia", "good morning", { hint: "bõ DEE-uh (nasal o)" }],
        ["obrigada", "thank you (said by a woman)", { hint: "oh-bree-GAH-duh", note: "What Lety says. You say obrigado." }]
      ]},
      { title: "Nasal sounds", items: [
        ["sim", "yes", { hint: "seeng, through the nose (no real g)" }],
        ["não", "no", { hint: "nown, through the nose" }],
        ["pão", "bread", { hint: "pown, through the nose" }],
        ["mãe", "mother", { hint: "mine, through the nose" }],
        ["bom", "good", { hint: "bõ (nasal, no m at the end)" }]
      ]},
      { title: "lh, nh and the throaty r", items: [
        ["filho", "son", { hint: "FEE-lyoo" }],
        ["vinho", "wine", { hint: "VEE-nyoo" }],
        ["rua", "street", { hint: "HROO-uh, throaty r like French" }],
        ["carro", "car", { hint: "KAH-hroo, rr is throaty" }],
        ["caro", "expensive", { hint: "KAH-roo, single r is a quick tap", note: "carro (car) and caro (expensive) only differ by the r sound." }]
      ]}
    ]
  },
  {
    id: "ola", icon: "👋", title: "Greetings", pt: "Olá!",
    tips: [
      "In Portugal people greet with two kisses on the cheeks (starting with the right cheek). Men greet each other with a handshake.",
      "Use \"tu\" with friends, Lety and people your age. With her parents and older people, be formal (more in the Family unit).",
      "\"Tchau\" is casual, \"adeus\" is a normal goodbye and a bit more final."
    ],
    lessons: [
      { title: "Hello & goodbye", items: [
        ["boa tarde", "good afternoon"],
        ["boa noite", "good evening / good night", { hint: "BOH-uh noyt" }],
        ["adeus", "goodbye", { hint: "uh-DEH-oosh" }],
        ["tchau", "bye"],
        ["até logo", "see you later"],
        ["até amanhã", "see you tomorrow"]
      ]},
      { title: "Being polite", items: [
        ["de nada", "you're welcome"],
        ["por favor", "please"],
        ["desculpe", "sorry / excuse me (formal)", { alt: ["desculpa"], note: "Desculpa is the informal version for friends." }],
        ["com licença", "excuse me (to get past someone)"],
        ["Está bem.", "OK.", { alt: ["Tá bem."], note: "In speech it often becomes \"Tá bem\"." }]
      ]},
      { title: "How are you?", items: [
        ["Tudo bem?", "How's it going? / All good?"],
        ["Tudo bem, obrigado.", "All good, thanks."],
        ["Como estás?", "How are you? (informal)", { br: "Como você está?", note: "Portugal uses \"tu\" (estás) with friends. Brazil uses \"você\"." }],
        ["Estou bem, e tu?", "I'm fine, and you?", { br: "Estou bem, e você?" }],
        ["Muito prazer.", "Nice to meet you."]
      ]}
    ]
  },
  {
    id: "eu", icon: "🙋", title: "About me", pt: "Chamo-me Dosse",
    tips: [
      "Big Portugal vs Brazil difference: in Portugal the little words me, te and se go AFTER the verb with a hyphen. \"Chamo-me Dosse\" (Portugal) vs \"Me chamo Dosse\" (Brazil).",
      "Portugal puts o or a before possessives: \"a minha namorada\", \"o meu pai\". Brazil often drops it.",
      "\"I'm doing something\" is estar a + verb in Portugal: \"estou a aprender\". Brazil says \"estou aprendendo\". Duolingo taught you the Brazilian one."
    ],
    lessons: [
      { title: "My name is…", items: [
        ["Chamo-me Dosse.", "My name is Dosse.", { hint: "SHAH-moo-muh", br: "Me chamo Dosse." }],
        ["Como te chamas?", "What's your name? (informal)", { br: "Como você se chama?" }],
        ["Como se chama?", "What's your name? (formal)"],
        ["Sou da Suécia.", "I'm from Sweden."],
        ["Sou sueco.", "I'm Swedish.", { note: "A Swedish woman is sueca." }],
        ["Vivo na Suécia.", "I live in Sweden.", { alt: ["Moro na Suécia."] }]
      ]},
      { title: "Languages", items: [
        ["Falo sueco e inglês.", "I speak Swedish and English."],
        ["Falo um pouco de português.", "I speak a little Portuguese."],
        ["Estou a aprender português.", "I'm learning Portuguese.", { br: "Estou aprendendo português." }],
        ["Quantos anos tens?", "How old are you? (informal)", { br: "Quantos anos você tem?" }],
        ["Tenho vinte e cinco anos.", "I'm twenty-five years old.", { note: "Swap in your own age once you learn the numbers." }]
      ]},
      { title: "My girlfriend", items: [
        ["A minha namorada é portuguesa.", "My girlfriend is Portuguese.", { br: "Minha namorada é portuguesa." }],
        ["Ela vive em Portugal.", "She lives in Portugal."],
        ["Gosto de música.", "I like music."],
        ["Gosto de jogar videojogos.", "I like playing video games.", { br: "Gosto de jogar videogame." }],
        ["Eu trabalho muito.", "I work a lot."]
      ]}
    ]
  },
  {
    id: "familia", icon: "👪", title: "Family", pt: "A família",
    tips: [
      "Meeting her family? Be formal with her parents. In Portugal \"você\" can sound cold or even rude, so avoid it. Use \"o senhor\" (to a man) or \"a senhora\" (to a woman), or just leave the word out: \"Como está?\"",
      "\"Prazer em conhecê-lo\" (to a man) and \"Prazer em conhecê-la\" (to a woman) are a safe, polite first line.",
      "Her parents will probably tell you to use tu after a while. Wait until they do."
    ],
    lessons: [
      { title: "The family", items: [
        ["a família", "the family"],
        ["o pai", "the father"],
        ["os pais", "the parents"],
        ["o irmão", "the brother"],
        ["a irmã", "the sister"],
        ["a namorada", "the girlfriend"]
      ]},
      { title: "More family", items: [
        ["o avô", "the grandfather", { note: "avô (grandfather) has a closed ô, avó (grandmother) has an open ó." }],
        ["a avó", "the grandmother"],
        ["a filha", "the daughter"],
        ["o sobrinho", "the nephew"],
        ["a sobrinha", "the niece"],
        ["Tens irmãos?", "Do you have siblings?"],
        ["Tenho uma irmã.", "I have a sister."]
      ]},
      { title: "Meeting her parents", items: [
        ["Esta é a minha família.", "This is my family."],
        ["Este é o meu pai.", "This is my father."],
        ["Prazer em conhecê-lo.", "Nice to meet you (to a man)."],
        ["Prazer em conhecê-la.", "Nice to meet you (to a woman)."],
        ["Como está?", "How are you? (formal)"],
        ["o senhor", "sir / you (polite, to a man)"],
        ["a senhora", "madam / you (polite, to a woman)"]
      ]}
    ]
  },
  {
    id: "mesa", icon: "🍽️", title: "At the table", pt: "À mesa",
    tips: [
      "Breakfast is \"pequeno-almoço\" in Portugal. \"Café da manhã\" is Brazilian.",
      "Ordering coffee: an espresso is \"uma bica\" in Lisbon and \"um cimbalino\" in Porto. \"Um café\" works everywhere.",
      "Praise the food. \"Está delicioso!\" goes a long way with a Portuguese family."
    ],
    lessons: [
      { title: "Meals", items: [
        ["o pequeno-almoço", "breakfast", { br: "o café da manhã" }],
        ["o almoço", "lunch"],
        ["o jantar", "dinner"],
        ["Bom apetite!", "Enjoy your meal!"],
        ["Tenho fome.", "I'm hungry."],
        ["Tenho sede.", "I'm thirsty."]
      ]},
      { title: "Food & drink", items: [
        ["a água", "water"],
        ["o pão", "the bread"],
        ["a cerveja", "beer"],
        ["uma bica", "an espresso (Lisbon)", { note: "In Porto it's \"um cimbalino\"." }],
        ["um galão", "a milky coffee in a glass"],
        ["Saúde!", "Cheers!"]
      ]},
      { title: "Family dinner", items: [
        ["Está delicioso!", "It's delicious!"],
        ["Está muito bom.", "It's very good."],
        ["Mais um pouco, por favor.", "A little more, please."],
        ["Já chega, obrigado.", "That's enough, thanks."],
        ["Estou satisfeito, obrigado.", "I'm full, thanks.", { note: "Polite way to say you're full. \"Estou cheio\" also works but is more casual." }],
        ["Pode passar-me o sal?", "Could you pass me the salt? (formal)", { br: "Pode me passar o sal?" }],
        ["Posso ajudar?", "Can I help?"]
      ]}
    ]
  },
  {
    id: "verbos", icon: "⚙️", title: "Key verbs", pt: "Verbos",
    tips: [
      "ser = to be (who or what something is: Sou sueco). estar = to be (how or where something is right now: Estou cansado).",
      "Present tense with tu ends in -s: tu falas, tu tens, tu estás. You'll use it all the time with Lety.",
      "Right now = estar a + verb: \"Estou a trabalhar\" (I'm working). This is the Portugal way."
    ],
    lessons: [
      { title: "To be & to have", items: [
        ["eu sou", "I am (who/what)"],
        ["tu és", "you are (informal)"],
        ["ela é", "she is"],
        ["eu estou", "I am (state/place)"],
        ["eu tenho", "I have"],
        ["tu tens", "you have (informal)"]
      ]},
      { title: "Want, go, like", items: [
        ["eu quero", "I want"],
        ["eu vou", "I go / I'm going"],
        ["Vamos!", "Let's go!"],
        ["Queres ir?", "Do you want to go?", { br: "Você quer ir?" }],
        ["Gosto de ti.", "I like you.", { br: "Gosto de você." }],
        ["Estou cansado.", "I'm tired."]
      ]},
      { title: "Right now", items: [
        ["Onde estás?", "Where are you?", { br: "Onde você está?" }],
        ["Estou em casa.", "I'm at home."],
        ["Estou a trabalhar.", "I'm working.", { br: "Estou trabalhando." }],
        ["Estou a jogar.", "I'm playing (a game).", { br: "Estou jogando." }],
        ["O que estás a fazer?", "What are you doing?", { br: "O que você está fazendo?" }],
        ["Estou feliz.", "I'm happy."]
      ]}
    ]
  },
  {
    id: "numeros", icon: "🔢", title: "Numbers & time", pt: "Números",
    tips: [
      "One and two have a feminine form: um/uma, dois/duas. \"Uma hora\", \"duas horas\".",
      "Weekdays are numbered: segunda-feira (Monday) means \"second day\". Saturday and Sunday are sábado and domingo.",
      "In speech the \"-feira\" is often dropped: \"Até segunda!\" = See you Monday!"
    ],
    lessons: [
      { title: "1 to 5", items: [
        ["um", "one", { note: "uma for feminine words: uma bica." }],
        ["quatro", "four"],
        ["cinco", "five"],
        ["duas", "two (feminine)"],
        ["zero", "zero"]
      ]},
      { title: "6 to 10", items: [
        ["seis", "six", { hint: "saysh" }],
        ["sete", "seven", { hint: "set" }],
        ["oito", "eight"],
        ["nove", "nine", { hint: "nov" }],
        ["dez", "ten", { hint: "desh" }]
      ]},
      { title: "When?", items: [
        ["hoje", "today", { hint: "OHZH" }],
        ["amanhã", "tomorrow"],
        ["ontem", "yesterday"],
        ["agora", "now"],
        ["mais tarde", "later"],
        ["o fim de semana", "the weekend"]
      ]},
      { title: "What time is it?", items: [
        ["Que horas são?", "What time is it?"],
        ["São três horas.", "It's three o'clock."],
        ["É uma hora.", "It's one o'clock."],
        ["segunda-feira", "Monday"],
        ["sexta-feira", "Friday"],
        ["sábado", "Saturday"],
        ["domingo", "Sunday"]
      ]}
    ]
  },
  {
    id: "lety", icon: "❤️", title: "For Lety", pt: "Para ti",
    tips: [
      "Portugal: \"Amo-te\". Brazil: \"Te amo\". Same rule as Chamo-me: the te goes after the verb.",
      "\"Saudades\" is the famous Portuguese word for missing someone. In Portugal it's usually plural: \"Tenho saudades tuas\".",
      "Portuguese people end messages with \"Beijinhos\" (little kisses), even with friends. To guy friends it's \"Abraço\"."
    ],
    lessons: [
      { title: "Missing you", items: [
        ["Tenho saudades tuas.", "I miss you.", { hint: "TEH-nyoo sow-DAHDSH TOO-ush", br: "Sinto sua falta." }],
        ["Estou com saudades.", "I'm missing you."],
        ["Estou a pensar em ti.", "I'm thinking of you.", { br: "Estou pensando em você." }],
        ["Quando nos vemos?", "When will we see each other?"],
        ["Mal posso esperar para te ver.", "I can't wait to see you."]
      ]},
      { title: "Sweet words", items: [
        ["Amo-te.", "I love you.", { hint: "AH-moo-t", br: "Te amo." }],
        ["Gosto muito de ti.", "I really like you / I care about you a lot."],
        ["o meu amor", "my love", { alt: ["meu amor"] }],
        ["querida", "darling (to a woman)"],
        ["És linda.", "You're beautiful.", { br: "Você é linda." }],
        ["Fazes-me feliz.", "You make me happy.", { br: "Você me faz feliz." }]
      ]},
      { title: "Good night", items: [
        ["Dorme bem.", "Sleep well."],
        ["Sonhos cor-de-rosa.", "Sweet dreams.", { note: "Literally \"pink dreams\". A very Portuguese way to say good night." }],
        ["Beijinhos", "Kisses (to end a message)", { hint: "bay-ZHEE-nyoosh" }],
        ["Um abraço", "A hug (to end a message to a friend)", { alt: ["Abraço"] }],
        ["Boa noite, amor.", "Good night, love."]
      ]}
    ]
  },
  {
    id: "ajuda", icon: "🆘", title: "Help!", pt: "Ajuda!",
    tips: [
      "\"Não percebo\" is the Portugal way to say \"I don't understand\". Brazil says \"Não entendo\".",
      "Don't be shy to ask people to slow down. European Portuguese is fast, and people are happy to help."
    ],
    lessons: [
      { title: "I don't understand", items: [
        ["Não percebo.", "I don't understand.", { hint: "nown per-SEH-boo", br: "Não entendo." }],
        ["Pode repetir, por favor?", "Could you repeat that, please? (formal)"],
        ["Podes falar mais devagar?", "Can you speak more slowly? (informal)"],
        ["Não sei.", "I don't know."],
        ["Claro!", "Of course!"]
      ]},
      { title: "Asking things", items: [
        ["Como se diz isto em português?", "How do you say this in Portuguese?"],
        ["O que significa?", "What does it mean?"],
        ["Onde é a casa de banho?", "Where's the bathroom?", { br: "Onde é o banheiro?" }],
        ["Quanto custa?", "How much is it?"],
        ["Pode ajudar-me?", "Can you help me? (formal)", { br: "Pode me ajudar?" }]
      ]}
    ]
  },
  {
    id: "detox", icon: "🇵🇹", title: "Duolingo detox", pt: "Portugal vs Brasil",
    tips: [
      "Everyday words differ between Portugal and Brazil. Lety will understand the Brazilian ones, but these are what you'll hear in Portugal.",
      "Careful: \"rapariga\" just means girl in Portugal, but it's an insult in Brazil. And Portugal's \"fixe\" (cool) is Brazil's \"legal\"."
    ],
    lessons: [
      { title: "Getting around", items: [
        ["o comboio", "the train", { br: "o trem" }],
        ["o autocarro", "the bus", { br: "o ônibus" }],
        ["o metro", "the subway / metro", { br: "o metrô" }],
        ["o telemóvel", "the mobile phone", { br: "o celular" }],
        ["o ecrã", "the screen", { br: "a tela" }],
        ["o rato", "the computer mouse", { br: "o mouse" }]
      ]},
      { title: "At home", items: [
        ["o frigorífico", "the fridge", { br: "a geladeira" }],
        ["o sumo", "the juice", { br: "o suco" }],
        ["a casa de banho", "the bathroom", { br: "o banheiro" }],
        ["o utilizador", "the user", { br: "o usuário" }]
      ]},
      { title: "Slang & people", items: [
        ["Fixe!", "Cool!", { br: "Legal!" }],
        ["Que giro!", "How cute! / How cool!", { br: "Que bonito!" }],
        ["o rapaz", "the boy", { br: "o garoto / o menino" }],
        ["a rapariga", "the girl", { br: "a garota / a menina", note: "Fine in Portugal, but an insult in Brazil!" }],
        ["o miúdo", "the kid", { br: "o garoto" }]
      ]}
    ]
  }
];
