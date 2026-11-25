"""Slot vocabularies for the TinyIntent data generator (English only)."""

NAMES = """Rahul Priya Arjun Sneha Ankit Neha Vikram Kavya Rohan Ananya Aditya Meera Karan Pooja Siddharth Isha
Varun Divya Nikhil Riya Amit Shreya Rajesh Sunita Manoj Deepa Harsh Tanvi Kunal Simran Ishaan Aarav Diya Kabir
Zara Yash Nisha Gaurav Aditi Sameer Lakshmi Ravi Anil Suresh Farhan Ayesha Imran Sana Joseph Mary Thomas Anita
Sam John Emma Alex Mike Sarah David Lisa Chris Olivia James Sophia Daniel Mia Ryan Zoe Ethan Ava Noah Grace Leo
Nina Omar Fatima Yusuf Aisha Wei Mei Carlos Maria Lucas Chloe Ben Hannah Jake Ella Max Ruby Tom Kate""".split()

FULL_NAMES = ["Raj Malhotra", "Priya Shah", "Rohit Verma", "Anjali Gupta", "Sarah Johnson", "Mike Chen",
              "David Lee", "Neha Kapoor", "Arjun Reddy", "Kavya Iyer", "Tom Wilson", "Emily Clark",
              "Vikram Singh", "Pooja Nair", "Sanjay Patel", "Meera Joshi", "Alex Kim", "Laura Brown"]

TITLED = ["Dr. Mehta", "Dr Rao", "Dr. Smith", "Uncle Ravi", "Aunt Meena", "Coach Taylor", "Professor Das",
          "Mr. Sharma", "Mrs. Iyer", "Miss Fernandes", "Doctor Kapoor", "Aunty Sunita", "Grandpa Joe"]

# Relations / roles: "my" may be prefixed in the command and is dropped from the contact label.
FAMILY = ["mom", "mum", "mother", "dad", "father", "papa", "mummy", "grandma", "grandpa", "granny", "nana",
          "brother", "sister", "bro", "sis", "wife", "husband", "son", "daughter", "uncle", "aunt", "aunty",
          "cousin", "boss", "manager", "teacher", "coach", "neighbour", "neighbor", "roommate", "best friend",
          "girlfriend", "boyfriend", "partner", "colleague", "landlord", "tutor", "babysitter", "driver"]

# Businesses / roles that usually take "the".
ROLES = ["plumber", "electrician", "office", "doctor", "dentist", "school", "pharmacy", "pizza place",
         "front desk", "hospital", "bank", "mechanic", "carpenter", "vet", "clinic", "landlord", "salon",
         "reception", "hotel", "car service centre"]

MESSAGES = [
    "I'm running late", "on my way", "I'll be there in 10 minutes", "call me when you're free", "happy birthday!",
    "see you at 7", "did you reach home?", "can you pick up milk on the way back?", "the meeting is cancelled",
    "I'm stuck in traffic", "dinner is ready", "running 15 minutes late", "can we reschedule to tomorrow?",
    "thanks for today", "good night", "good morning!", "miss you", "I'll call you back", "where are you?",
    "I'm outside", "please send me the address", "the keys are under the mat", "don't forget the tickets",
    "let's meet at the cafe", "I reached safely", "bring an umbrella", "the movie starts at 8:30",
    "can you send me the notes?", "I'm at the gate", "start without me", "save me a seat", "I'll be home by 9",
    "what time is the party?", "ok sounds good", "yes", "no worries", "sorry I missed your call",
    "please call the plumber", "pay the electricity bill today", "the train is delayed by 20 minutes",
    "I'm in a meeting, will call later", "lunch at 1?", "meet me at the parking lot", "the wifi password is on the fridge",
    "can you feed the cat?", "I left my charger at your place", "the parcel has arrived", "happy anniversary!",
    "congratulations!", "get well soon", "are you coming to the party?", "I'll be 5 minutes late", "leaving now",
    "just landed", "boarding the flight now", "I'm at the hospital, all good", "pick me up at 6",
    "the doctor's appointment is at 4 pm", "I need the report by Friday", "can you call mom?", "love you",
    "how was the interview?", "the cake is in the fridge", "don't wait for me for dinner", "I'm almost there",
    "the class is cancelled today", "please bring the charger", "what's the plan for tonight?",
    "let's do lunch tomorrow", "I've sent the money", "check your email", "the door is unlocked",
    "I'll pick up the kids", "buy some bread on the way home", "school closes early today", "see you soon",
    "my phone is about to die", "call me back asap", "the meeting moved to 3 pm", "is the shop open?",
    "can you send the photos?", "the gas cylinder is empty", "remember to lock the door", "thank you so much",
    "I'll be home late tonight", "can we talk later?", "I got the job!", "the match starts at 7:30",
    "please water the plants", "on the way, 10 mins", "good luck for the exam", "reached the office",
    "the car is ready", "I'm waiting downstairs", "can you share the location?", "running behind schedule",
    "it's raining here", "flight is on time", "I'll bring dessert", "where did you park?",
    "the bill is 1200 rupees", "let's leave at 8", "the kids are asleep", "I'll call after the meeting",
    "can you help me move on Saturday?", "the plumber is coming at 11", "don't forget your passport",
    "happy new year!", "merry christmas!", "the groceries are delivered", "I finished the report",
    "can you bring a jacket?", "see you at the station", "meeting room 4b", "the password is sunshine99",
    "I'll take the 6:15 train", "ok", "sure", "on it", "be there in 5", "almost done",
]

SONGS = ["blinding lights", "bohemian rhapsody", "perfect", "believer", "levitating", "hotel california", "imagine",
         "yesterday", "thriller", "billie jean", "rolling in the deep", "someone like you", "uptown funk", "bad guy",
         "stay", "as it was", "anti-hero", "flowers", "cruel summer", "viva la vida", "fix you", "yellow", "numb",
         "in the end", "lose yourself", "smells like teen spirit", "sweet child o' mine", "wonderwall", "let it be",
         "hey jude", "dancing queen", "take on me", "africa", "counting stars", "thunder", "radioactive", "happier",
         "sunflower", "starboy", "heat waves", "peaches", "drivers license", "good 4 u", "watermelon sugar",
         "dynamite", "butter", "senorita", "closer", "faded", "shallow", "rockstar", "circles", "greedy",
         "espresso", "paint the town red", "vampire", "golden hour", "die with a smile", "birds of a feather",
         "night changes", "photograph", "thinking out loud", "all of me", "a thousand years", "despacito remix",
         "believer acoustic", "levels", "wake me up", "titanium", "clocks", "the scientist", "mr brightside"]

# (no artists starting with "the": short query slots drop one leading determiner)
ARTISTS = ["ed sheeran", "coldplay", "arijit singh", "ar rahman", "drake", "adele", "bts",
           "imagine dragons", "billie eilish", "dua lipa", "bruno mars", "eminem", "linkin park", "queen",
           "michael jackson", "beyonce", "rihanna", "shakira", "justin bieber", "ariana grande",
           "post malone", "kendrick lamar", "travis scott", "lady gaga", "maroon 5", "one direction", "harry styles",
           "olivia rodrigo", "sza", "doja cat", "metallica", "pink floyd", "led zeppelin", "nirvana", "daft punk",
           "avicii", "shreya ghoshal", "diljit dosanjh", "ap dhillon", "prateek kuhad",
           "sabrina carpenter", "chappell roan", "zach bryan", "bad bunny", "karol g", "sia", "katy perry",
           "kanye west", "frank ocean", "lana del rey", "arctic monkeys", "u2", "abba",
           "elton john", "lata mangeshkar", "kk", "weeknd", "taylor swift", "selena gomez", "charlie puth"]

GENRES = ["lofi", "lo-fi", "jazz", "classical", "rock", "hip hop", "edm", "relaxing", "chill", "workout", "sleep",
          "study", "piano", "acoustic", "90s", "80s", "bollywood", "country", "metal", "reggae", "k-pop", "punjabi",
          "instrumental", "romantic", "party", "sad", "happy", "indie", "pop", "blues", "soul", "r&b", "techno",
          "house", "devotional", "ambient", "focus", "dance", "retro", "old hindi"]

AMBIENT = ["rain sounds", "white noise", "ocean waves", "forest sounds", "brown noise", "thunderstorm sounds",
           "fireplace sounds", "birds chirping", "meditation music", "sleep sounds", "binaural beats"]

PODCASTS = ["the joe rogan experience", "the daily", "huberman lab", "lex fridman", "serial", "ted talks daily",
            "stuff you should know", "freakonomics", "the diary of a ceo", "how i built this", "my first million",
            "planet money", "radiolab", "crime junkie", "the tim ferriss show", "the ranveer show",
            "acquired", "hidden brain", "the mel robbins podcast", "call her daddy", "smartless", "armchair expert"]

VIDEOS = ["funny cat videos", "football highlights", "pasta recipes", "minecraft gameplay", "the new iphone review",
          "how to make cold coffee", "yoga for beginners", "guitar lessons", "mr beast", "lofi hip hop radio",
          "a ted talk on happiness", "space documentaries", "car reviews", "standup comedy", "movie trailers",
          "news live", "f1 highlights", "chess openings", "a makeup tutorial", "home workouts", "dog training tips",
          "travel vlogs", "a python tutorial", "baby shark", "cocomelon", "ipl highlights", "wwe highlights",
          "unboxing videos", "asmr", "satisfying videos", "drawing tutorials", "cooking shows",
          "the latest trailer", "music videos", "dance covers", "live news", "nature documentaries",
          "tennis highlights", "basketball highlights", "magic tricks", "science experiments", "kids songs"]

HOWTO = ["how to tie a tie", "how to change a tyre", "how to make pancakes", "how to fold a shirt",
         "how to do a push up", "how to solve a rubik's cube", "how to braid hair", "how to make a paper plane",
         "how to clean a laptop screen", "how to plant tomatoes", "how to knit", "how to cook rice",
         "how to make a smoothie", "how to do a plank", "how to jump start a car", "how to fix a squeaky door",
         "making sourdough bread", "learning to juggle", "drawing a cartoon face", "basic guitar chords",
         "stretching for back pain", "the history of rome", "black holes", "the solar system"]

PLAYLISTS = ["workout playlist", "chill playlist", "road trip playlist", "party playlist", "sleep playlist",
             "study playlist", "liked songs", "discover weekly", "daily mix", "focus playlist", "morning playlist",
             "gym playlist", "running mix", "release radar", "favourites", "dinner playlist", "throwback playlist",
             "rainy day playlist", "coding playlist", "yoga playlist"]

ALBUMS = ["new taylor swift album", "latest coldplay album", "new drake album", "latest ed sheeran album",
          "new album by the weeknd", "latest arijit singh album", "new billie eilish album", "abbey road album",
          "thriller album", "dark side of the moon"]

# canonical app name -> surface forms (the canonical lowercase name is the label)
APPS = {
    "whatsapp": ["whatsapp", "WhatsApp"], "instagram": ["instagram", "Instagram"], "youtube": ["youtube", "YouTube"],
    "youtube music": ["youtube music", "YouTube Music"], "spotify": ["spotify", "Spotify"], "gmail": ["gmail", "Gmail"],
    "chrome": ["chrome", "Chrome", "google chrome"], "camera": ["camera"], "gallery": ["gallery"], "photos": ["photos"],
    "google photos": ["google photos"], "calculator": ["calculator"], "calendar": ["calendar"], "clock": ["clock"],
    "settings": ["settings"], "play store": ["play store", "Play Store"], "google maps": ["google maps", "Google Maps"],
    "maps": ["maps"], "facebook": ["facebook", "Facebook"], "messenger": ["messenger"], "twitter": ["twitter"],
    "telegram": ["telegram", "Telegram"], "snapchat": ["snapchat", "Snapchat"], "netflix": ["netflix", "Netflix"],
    "prime video": ["prime video", "amazon prime video"], "hotstar": ["hotstar", "disney hotstar"],
    "amazon": ["amazon", "Amazon"], "flipkart": ["flipkart"], "zomato": ["zomato"], "swiggy": ["swiggy"],
    "uber": ["uber", "Uber"], "ola": ["ola"], "paytm": ["paytm"], "phonepe": ["phonepe"], "google pay": ["google pay", "gpay"],
    "linkedin": ["linkedin", "LinkedIn"], "messages": ["messages"], "contacts": ["contacts"], "phone": ["phone", "dialer"],
    "notes": ["notes"], "google keep": ["google keep", "keep notes"], "files": ["files", "file manager"],
    "google drive": ["google drive", "drive"], "zoom": ["zoom", "Zoom"], "microsoft teams": ["microsoft teams", "teams"],
    "slack": ["slack"], "discord": ["discord"], "reddit": ["reddit"], "pinterest": ["pinterest"],
    "truecaller": ["truecaller"], "shazam": ["shazam"], "duolingo": ["duolingo"], "notion": ["notion"],
    "google translate": ["google translate", "translate"], "samsung health": ["samsung health"],
    "voice recorder": ["voice recorder", "recorder"], "outlook": ["outlook"], "canva": ["canva"],
    "threads": ["threads"], "kindle": ["kindle"], "audible": ["audible"], "weather": ["weather"],
    "chatgpt": ["chatgpt", "ChatGPT"], "gemini": ["gemini"], "candy crush": ["candy crush"],
    "subway surfers": ["subway surfers"], "myntra": ["myntra"], "jiocinema": ["jiocinema"], "instamart": ["instamart"],
    "google": ["google"], "files by google": ["files by google"], "samsung notes": ["samsung notes"],
}

GENERIC_PLACES = ["airport", "railway station", "bus stand", "metro station", "mall", "beach", "park", "gym",
                  "hospital", "library", "post office", "police station", "zoo", "museum", "lake", "temple",
                  "church", "mosque", "stadium", "university", "college", "school", "bank", "pharmacy",
                  "supermarket", "market", "cinema", "petrol pump", "gas station", "atm", "coffee shop", "bakery",
                  "vet", "train station", "bus station", "hotel", "convention centre", "dentist", "hardware store",
                  "car wash", "playground", "swimming pool", "court", "passport office", "tech park", "food court"]

NAMED_PLACES = ["India Gate", "Connaught Place", "MG Road", "Marine Drive", "Gateway of India", "Phoenix Mall",
                "Select Citywalk", "Cyber Hub", "Koramangala", "Indiranagar", "Bandra", "Andheri East", "Powai",
                "Electronic City", "Whitefield", "Hitech City", "Salt Lake", "Park Street", "Times Square",
                "Central Park", "the Eiffel Tower", "Golden Gate Bridge", "Big Ben", "Starbucks", "McDonald's",
                "IKEA", "Decathlon", "the Apple Store", "the Taj Mahal", "Qutub Minar", "Lodhi Garden", "Juhu Beach",
                "Cubbon Park", "Lalbagh", "Banjara Hills", "Charminar", "Howrah Bridge", "Jubilee Hills",
                "Brigade Road", "Hauz Khas", "Sector 18 Noida", "DLF Phase 3", "Kalyani Nagar", "Baner"]

ADDRESSES = ["42 park street", "221b baker street", "5th avenue", "12 mg road", "14 church street",
             "7 lake view road", "house number 23", "flat 4b green park", "block c sector 62", "100 main street",
             "3rd cross road", "plot 9 industrial area"]

POSSESSIVE_PLACES = ["mom's place", "grandma's house", "Rahul's house", "Priya's office", "my sister's place",
                     "dad's office", "the kids' school", "Arjun's apartment", "my friend's house", "uncle's farmhouse"]

NOTES = [
    "parking is on level 2, spot C14", "my passport is in the blue folder", "call the insurance company about the claim",
    "idea: a reminder app for plants", "the office wifi password is green-apple-77", "dentist said to floss more",
    "gift ideas for dad: watch, wallet", "book recommendations: atomic habits, deep work", "the car needs an oil change at 15000 km",
    "meeting notes: launch moved to next month", "back up the laptop this weekend", "the gym locker pin is 2580",
    "grocery list: eggs, bread, milk", "my shoe size is 9", "the landlord's number is 98765 43210",
    "pay the maid on the 1st", "bike lock combination 3719", "the new neighbour's name is Kiran",
    "room 304 at the hotel", "the spare key is with Mrs. Iyer", "try the new thai place on 5th street",
    "the warranty expires in june", "the plants need water every 3 days", "flight PNR is X7Y2Q9",
    "blood group is O positive", "the meeting room code is 4410", "renew the domain before april",
    "the kids' school starts at 8:15", "milk delivery stopped for a week", "the router admin password is on the box",
    "start running 3 times a week", "the electrician charged 600 rupees", "movie to watch: interstellar",
    "the lift is out of order", "cake recipe: 2 cups flour, 1 cup sugar", "the bus leaves at 7:40",
    "Priya's birthday is on the 12th", "lent 500 rupees to Rohan", "the tailor needs 2 more days",
    "my locker number is 213", "the printer ink is HP 680", "water filter changed today",
    "car insurance number is IN-44-55821", "the dog's vet appointment is next tuesday", "visa interview documents ready",
    "the cable guy comes on thursday", "my seat is 14A", "the conference is in hall 2",
    "favourite pizza: farmhouse with extra cheese", "the fridge makes a weird noise", "gas booking number 1906",
    "the train is from platform 6", "a podcast idea about budget travel", "my parcel tracking id is 7788123",
    "electricity meter reading 4521", "paid the society maintenance", "the pharmacy closes at 10",
    "my new employee id is 50213", "sunscreen is in the top drawer", "the wifi at grandma's is BSNL-2G",
    "buy a birthday gift for Ananya", "the plumber's name is Suresh", "my bank branch code is 0042",
    "the quiz answer was mercury", "jacket size is medium", "the house tax is due in march",
    "the code for the gate is 1934", "the key is under the flower pot", "my hotel booking id is HB2291",
    "the doctor prescribed 5 days of rest", "the movie night is at Karan's", "my fuel average is 18 kmpl",
    "the cat eats twice a day", "the bookshelf screws are size 4", "laptop serial number 5CG82211",
    "the train coach is B3", "the gym opens at 6 am", "the new password hint is my first pet",
    "save 10 percent of salary every month", "the drill is in the garage", "Wi-Fi name is HOME_5G",
]

TASKS = [
    "call the bank", "pay the electricity bill", "take my medicine", "water the plants", "pick up the kids from school",
    "submit the assignment", "buy groceries", "call mom", "check the oven", "book train tickets",
    "order a cake for Priya's birthday", "transfer money to dad", "pay 500 to the milkman", "renew the car insurance",
    "drink water", "stretch", "go for a walk", "send the invoice", "back up my phone", "charge the laptop",
    "feed the dog", "take out the trash", "lock the main door", "turn off the geyser", "return the library books",
    "pick up the dry cleaning", "wish Rahul a happy birthday", "join the team call", "pay the credit card bill",
    "recharge my phone", "cancel the gym membership", "buy a gift for mom", "check my email", "clean the fridge",
    "call the plumber", "pack my bag", "take the chicken out of the freezer", "start the washing machine",
    "move the car", "attend the yoga class", "prepare for the interview", "book a cab for the airport",
    "pay the rent", "call grandma", "submit the tax return", "buy milk", "take the cake out of the oven",
    "reply to Sarah's email", "update my resume", "order more printer ink", "pay the school fees",
    "check on the baby", "take a break", "stand up and walk around", "call the doctor about the results",
    "collect the parcel", "pick up Neha from the station", "file the expense report", "bring the umbrella",
    "switch off the lights", "put the clothes in the dryer", "book a table for dinner", "order dog food",
    "buy a train ticket to Pune", "send the photos to Arjun", "pay the internet bill", "get the car serviced",
    "call the electrician", "check the mail", "drop off the package", "pick up my prescription",
    "set up the projector", "finish the slides", "practise the guitar", "read a chapter of my book",
    "meditate for ten minutes", "do my physio exercises", "text Kavya about the trip", "renew my passport",
    "buy flowers for Meera", "check the stock price", "go to the bank", "water the garden",
    "turn the heater off", "put the rice on", "call the landlord about the leak", "buy batteries",
    "pay the gas bill", "check the train status", "leave for the airport", "take my vitamins",
]

EVENTS = ["my dentist appointment", "the team meeting", "mom's birthday", "dad's birthday", "my flight",
          "the parent teacher meeting", "the electricity bill", "my interview", "the client call", "the yoga class",
          "my doctor's appointment", "the car service", "the school recital", "our anniversary", "the gym session",
          "the project deadline", "the movie", "the concert", "my driving test", "the exam", "the webinar",
          "the standup", "the board meeting", "my therapy session", "the vet appointment", "the cricket match",
          "the farewell party", "the wedding", "the haircut", "the team lunch"]

SEARCH_TOPICS = [
    "best running shoes", "flights from delhi to mumbai", "hotels in manali", "used cars under 5 lakh",
    "how to make pancakes", "pizza places near me", "symptoms of dengue", "python list comprehension",
    "iphone 17 price", "train timings from pune to mumbai", "weather in london", "latest cricket scores",
    "stock price of tata motors", "movie showtimes near me", "best laptops under 60000", "recipe for butter chicken",
    "how to fix a flat tire", "a pharmacy open now", "gift ideas for a 5 year old", "the world cup schedule",
    "the exchange rate from dollar to rupee", "the meaning of serendipity", "cheap hotels in goa", "bus from bangalore to mysore",
    "the nearest hospital", "home remedies for a cold", "best budget phones", "the population of canada",
    "how to learn chess", "upcoming movies this month", "the ipl points table", "flights to dubai",
    "vegetarian restaurants nearby", "how to grow tomatoes", "the best time to visit kerala", "electric scooters under 1 lakh",
    "the capital of brazil", "dog friendly cafes", "how to write a cover letter", "the price of gold today",
    "how to cancel a train ticket", "the latest tech news", "lyrics of bohemian rhapsody", "free online courses",
    "the score of the india match", "how to reset a router", "the side effects of ibuprofen", "best pizza in town",
    "the distance from earth to mars", "netflix new releases", "how to make cold brew", "the tallest building in the world",
    "a good dentist near me", "the box office collection of the new movie", "what to cook for dinner",
    "car rental in jaipur", "the best books of 2025", "how to change my gmail password", "the current inflation rate",
    "who won the oscars", "the history of the roman empire", "how to tie a bow tie", "tips for a job interview",
]

QUESTIONS = [
    "what is the capital of australia", "who is the ceo of google", "how tall is the eiffel tower",
    "how many days until christmas", "what's 15 percent of 240", "when is the next solar eclipse",
    "how do i reset my router", "why is the sky blue", "who won the ipl last year", "what does ubiquitous mean",
    "is it going to rain today", "what's the weather like tomorrow", "how far is the moon", "what time does the mall close",
    "what's the population of japan", "who wrote harry potter", "how do you boil an egg", "what's the speed of light",
    "how many calories in a banana", "what is the boiling point of water", "who painted the mona lisa",
    "when was the taj mahal built", "how old is the universe", "what's the time in new york", "what is a black hole",
    "how do i make tea", "what's the dollar rate today", "who is the prime minister of the uk", "how does wifi work",
    "what's the longest river in the world", "is the stock market open today", "how many players in a cricket team",
    "what's the full form of nasa", "how do i get rid of hiccups", "what's the weather in mumbai",
    "will it be sunny this weekend", "how much is a kilo in pounds", "who invented the telephone",
    "how do i clear my browser cache", "what's the best way to learn coding", "what is the square root of 144",
    "when does the new season of stranger things come out", "what's a good name for a puppy",
    "how many continents are there", "what is machine learning", "how long does it take to boil rice",
    "where is the great barrier reef", "who sings shape of you", "how do airplanes fly", "what's trending today",
    "what's the score in the football match", "how hot is the sun", "is coffee bad for you",
    "what's the difference between a crocodile and an alligator", "how do i convert celsius to fahrenheit",
    "what are the symptoms of covid", "which is the largest ocean", "how much does an iphone cost",
    "what time is sunset today", "who is the richest person in the world", "how many grams in an ounce",
    "can dogs eat chocolate", "what's the meaning of déjà vu", "why do cats purr", "how deep is the ocean",
]

PLAIN_QUERIES = ["weather in london", "ipl schedule", "gold price today", "news about the elections",
                 "dollar to rupee", "cricket score", "stock market news", "movies this weekend", "petrol price in delhi",
                 "weather tomorrow", "latest news", "bitcoin price", "formula 1 results", "traffic updates",
                 "trending news", "football scores", "air quality in delhi", "sensex today", "nba scores",
                 "weather this weekend in pune", "election results", "train status 12951", "flight status AI 101",
                 "holidays in december", "sunrise time tomorrow", "covid cases today", "best deals today",
                 "new phone launches", "exam results", "tennis scores"]

TIMER_LABELS_N = ["pasta", "tea", "laundry", "egg", "workout", "oven", "nap", "study", "meditation", "plank",
                  "rice", "pizza", "cookie", "bread", "steak", "brownie", "parking", "break", "focus", "homework",
                  "chicken", "potato", "coffee", "face mask", "hair dye", "noodle", "soup", "cake", "tv", "reading",
                  "dough", "yoga", "pomodoro", "cooldown", "roast", "popcorn", "boiled egg", "screen time", "charging",
                  "dryer"]

TIMER_LABELS_NP = ["the pasta", "my workout", "the eggs", "laundry", "my nap", "the oven", "the rice", "my study session",
                   "the cake", "the pizza", "the cookies", "the chicken", "my tea", "the potatoes", "the bread",
                   "my break", "the steak", "the soup", "the washing machine", "the parking meter", "my homework",
                   "my meditation", "the roast", "the noodles", "the kids' screen time", "my face mask", "the dough",
                   "the brownies", "the laundry", "my plank"]

ALARM_LABELS_N = ["gym", "work", "medicine", "meds", "school", "flight", "standup", "yoga", "run", "prayer", "study",
                  "meeting", "pills", "class", "train", "bus", "jog", "breakfast", "office", "walk", "tuition",
                  "practice", "swim", "interview", "exam", "college", "shift", "cricket", "insulin", "pickup"]

ALARM_LABELS_NP = ["my flight", "the gym", "work", "school", "my meds", "the train", "my run", "the school run",
                   "my morning walk", "the interview", "my shift", "the early meeting", "yoga class", "my exam",
                   "the bus", "my medicine", "office", "prayer", "my class", "the airport pickup"]

CITIES = ["goa", "delhi", "mumbai", "bangalore", "chennai", "kolkata", "hyderabad", "pune", "jaipur", "dubai",
          "london", "singapore", "paris", "new york", "manali", "shimla", "kochi", "lucknow", "ahmedabad", "bali"]

# Unknown / unsupported look-alikes
ROOMS = ["living room", "bedroom", "kitchen", "bathroom", "hall", "balcony", "study", "kids' room", "garage",
         "porch", "dining room", "guest room", "office", "hallway"]
APPLIANCES = ["fan", "ceiling fan", "ac", "air conditioner", "heater", "geyser", "water heater", "tv", "television",
              "washing machine", "dishwasher", "microwave", "oven", "coffee machine", "robot vacuum", "air purifier",
              "smart plug", "fridge", "lamp", "night lamp", "humidifier", "inverter", "water pump", "doorbell camera"]
DOORS = ["front door", "back door", "main door", "garage door", "gate", "smart lock"]
AMOUNTS = ["500", "200 rupees", "1000 rupees", "50 dollars", "2,000", "300 bucks", "100", "750 rupees", "5000"]
PAY_APPS = ["google pay", "gpay", "paytm", "phonepe", "upi", "venmo", "paypal", "bhim"]
BILLS = ["electricity", "phone", "gas", "water", "internet", "credit card", "dth", "broadband"]
FOODS = ["a pizza", "biryani", "a burger", "chinese food", "sushi", "dinner", "a coffee", "groceries", "milk",
         "a cake", "dosa", "momos", "ice cream", "a sandwich", "breakfast", "vegetables", "medicines"]
FOOD_APPS = ["swiggy", "zomato", "uber eats", "dominos", "mcdonald's", "blinkit", "zepto", "bigbasket",
             "instamart", "amazon fresh", "starbucks"]
RIDES = ["an uber", "a cab", "an ola", "a taxi", "an auto", "a rapido", "a ride", "an uber xl", "a bike taxi"]
SHOPS = ["amazon", "flipkart", "myntra", "meesho", "ebay", "nykaa", "croma"]
ITEMS = ["a phone case", "headphones", "a new charger", "running shoes", "a book", "a laptop bag", "airpods",
         "a smartwatch", "a power bank", "a water bottle", "a birthday gift", "detergent"]
MOVIES = ["the new avengers movie", "dune", "oppenheimer", "a movie", "the 7 pm show", "the new pixar film",
          "jawan", "the batman", "inside out 2"]
RESTAURANTS = ["the italian place", "barbeque nation", "olive garden", "a nice restaurant", "the rooftop cafe",
               "taj", "nando's", "the sushi bar"]

CHITCHAT = [
    "hi", "hello", "hey there", "good morning", "good evening", "good night", "how are you", "how's it going",
    "what's your name", "who made you", "are you a robot", "thank you", "thanks", "thanks a lot", "you're awesome",
    "tell me a story", "sing a song", "i'm bored", "i'm sad", "what can you do", "do you like music",
    "you're funny", "lol", "ok cool", "nice", "never mind", "how old are you", "do you dream", "are you real",
    "i'm tired", "i'm hungry", "you are smart", "you're the best", "good job", "well done", "bye", "see you later",
    "talk to me", "can we chat", "what do you think about me", "i'm happy today", "do you have feelings",
    "where do you live", "what's your favourite colour", "are you single", "do you love me", "you're annoying",
    "that's wrong", "you're useless", "haha", "wow", "cool", "awesome", "great", "i don't know", "maybe later",
    "what's up with you", "what are you doing", "can you hear me", "testing testing", "hello hello",
    "are you there", "say something", "make me laugh", "give me a compliment", "i had a bad day",
    "do you sleep", "what's your favourite movie", "are you better than siri", "who is your creator",
    "how was your day", "good afternoon", "happy diwali", "merry christmas", "cheers", "yo", "sup",
    "nothing", "forget it", "no thanks", "yes please", "not now", "you rock", "i like you",
    "tell me something interesting", "let's play a game", "knock knock", "what's your purpose",
]
