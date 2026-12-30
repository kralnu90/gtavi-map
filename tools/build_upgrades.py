#!/usr/bin/env python3
"""Build the Permanent Upgrades & Missables data (v0.1.6).

Writes app/data/story.json (story checkpoints in order) and app/data/upgrades.json
(upgrade cards + missables). Every fact below was read in the sources listed on
the item and rewritten in our own words. Nothing is scraped or copied.

Confidence rule (same idea as buildings and cheat codes):
  confirmed - at least two independent outlets we read directly agree.
              Stealthy Gaming summarises other outlets, so it counts as the second
              outlet only where it credits someone other than Beebom for that fact.
  reported  - only one outlet we read says it.
  disputed  - outlets we read disagree on something that matters (the card says what).
Pins link only to existing Open GTA 6 Map markers (CC BY 4.0). No pin is invented:
items without a matching marker have no Show on Map spot.

Usage: python3 tools/build_upgrades.py app/data
"""
import json, os, sys

CHECKED = "2026-12-30"

SOURCES = {
    "BB1": ("Beebom: Chapter 1 missables", "https://beebom.com/gta-6-chapter-1-missable-items-activities/"),
    "BB2": ("Beebom: Chapter 2 missables", "https://beebom.com/gta-6-chapter-2-missables-items/"),
    "BB3": ("Beebom: Chapter 3 missables", "https://beebom.com/gta-6-chapter-3-missables-items/"),
    "BB4": ("Beebom: Chapter 4 missables", "https://beebom.com/gta-6-chapter-4-missables-items/"),
    "BBS": ("Beebom: permanent stat boosts", "https://beebom.com/all-gta-6-permanent-stat-boost-missions/"),
    "BBM": ("Beebom: mission list", "https://beebom.com/gta-6-missions-list-walkthrough/"),
    "GRM": ("Game Rant: missables and points of no return", "https://gamerant.com/gta-6-missables-points-of-no-return-grand-theft-auto-6/"),
    "GRS": ("Game Rant: permanent stat upgrades", "https://gamerant.com/gta-6-all-permanent-stat-upgrades-health-stamina-focus-boosts-grand-theft-auto-6/"),
    "SGM": ("Stealthy Gaming: missables", "https://stealthygaming.com/gta-6-missables/"),
    "SGS": ("Stealthy Gaming: stat boosts", "https://stealthygaming.com/gta-6-stat-boosts/"),
    "VICE": ("VICE: stat boosts for both characters", "https://www.vice.com/en/article/gta-6-permanent-stat-boosts-both-characters/"),
    "KN": ("Khel Now: permanent stat boosts", "https://khelnow.com/gaming/gta-6-permanent-health-stamina-focus-upgrade-202612"),
    "OG6": ("Open GTA 6 Map community data (CC BY 4.0)", "https://github.com/fbritoferreira/gta6"),
}

SECTIONS = [
    {"key": "character", "name": "Character upgrades", "icon": "💪"},
    {"key": "weapons", "name": "Weapons and gear", "icon": "🔫"},
    {"key": "vehicles", "name": "Vehicles", "icon": "🚗"},
    {"key": "property", "name": "Properties and business income", "icon": "🏠"},
    {"key": "activities", "name": "Activities with permanent rewards", "icon": "🏁"},
]

# ---------------------------------------------------------------- story order
# Mission names and order: Beebom's mission list. Points of no return: Game Rant,
# Beebom and Stealthy Gaming agree on all five.
CH = {1: [], 2: [], 3: [], 4: [], 5: []}
def ms(ch, id, name, no=None, pnr=False, note="", soft=False):
    CH[ch].append({"id": id, "ch": ch, "name": name, "no": no, "pnr": pnr, "soft": soft, "note": note})

ms(1, "c1-start", "Start of Chapter 1")
ms(1, "pipework", "Pipework", 6)
ms(1, "feng-shui", "Feng Shui", 9)
ms(1, "down-to-earth", "Down to Earth", 13)
ms(1, "day-release", "Day Release", 16)
ms(1, "swamped", "Swamped", 19)
ms(1, "don-gone", "Don Gone", 20)
ms(1, "tourist-trap", "Tourist Trap", 22, pnr=True,
   note="Runs straight into the last missions of the chapter with no free roam. Jason's Key Lento house, the cash you carry and his car go with it.")
ms(1, "home-sweet-home", "Home Sweet Home", 23)
ms(2, "c2-start", "Start of Chapter 2")
ms(2, "overnight-charges", "Overnight Charges", 3)
ms(2, "girls-trip", "Girl's Trip", 5)
ms(2, "new-look", "New Look", 7)
ms(2, "coffee-break", "Coffee Break", 15)
ms(2, "afternoon-delight", "Afternoon Delight", 17)
ms(2, "checking-out", "Checking Out", 18, pnr=True,
   note="Ends your stay at the Starlet Motel. You can visit Port Gellhorn later, but not your old room or what was left in it.")
ms(3, "c3-start", "Start of Chapter 3")
ms(3, "dubious", "Dubious Provenance", 3)
ms(3, "safe-word", "Safe Word", 25)
ms(3, "missing-link", "The Missing Link", 26)
ms(3, "bricked-up", "Bricked Up", 29)
ms(3, "cartel-heist", "The Cartel Heist", 31, pnr=True,
   note="Beebom says Chapter 3 has no exact cut-off, but every guide treats the start of this mission as the safe deadline. The Bayside apartment goes with it.")
ms(4, "c4-start", "Start of Chapter 4")
ms(4, "pool-day", "Pool Day", 3)
ms(4, "company-cars", "Company Cars", 4)
ms(4, "lawyer-up", "Lawyer Up", 5)
ms(4, "party-hard", "Party Hard", 7)
ms(4, "photo-shoot", "Photo/Shoot", 9)
ms(4, "making-gainz", "Making Gainz", 10)
ms(4, "power-play", "Power Play", 23)
ms(4, "headliners", "Headliners", 29)
ms(4, "vcia-takedown", "VCIA Takedown", 30)
ms(4, "sunset", "Sunset (the note at the Y Hotel front desk)", 33, pnr=True,
   note="Picking up the note starts a long run of story missions with no free roam, and your checking account is frozen. Bank or carry the cash you want first.")
ms(5, "c5-start", "Start of Chapter 5")
ms(5, "protective-custody", "Protective Custody (Proceed or Postpone at Abe's door)", 9, pnr=True, soft=True,
   note="After the credits the game puts you back just before this point, so no missables are listed here.")
MILESTONES = [m for c in sorted(CH) for m in CH[c]] + [{"id": "end", "ch": 6, "name": "Story finished", "no": None, "pnr": False, "soft": False, "note": ""}]
ORDER = {m["id"]: i for i, m in enumerate(MILESTONES)}

# ---------------------------------------------------------------- items
ITEMS = []
def item(**k):
    base = dict(sec=[], pinKind=None, who="unknown", steps=[], reward="", pay=None, req="", miss=None, until=None, during=None,
                frm=None, window="", ch=None, pins=[], conf="reported", src=[], note="", spoil=True, hint="", type="activity")
    base.update(k)
    base["from"] = base.pop("frm")
    ITEMS.append(base)

# ===== Character upgrades
item(id="alien-questline", name="UFO abduction and Alien Dreams", sec=["character"], type="upgrade", who="either", spoil=False,
     hint="Raises all three stats", reward="Permanent rise to maximum Health, Stamina and Focus (no exact amounts published).",
     steps=["From Chapter 2, go out late at night to the road near the Starlet Motel and look for a parked car with its lights flashing.",
            "Follow the trail of clothes into the woods until the abduction happens.",
            "Keep playing as the same character and sleep until you get an alien dream.",
            "Solve the dream puzzle, then find the real facility it points to.",
            "Rescue the alien there to get the boost."],
     req="Chapter 2 or later, late at night. The character who was abducted has to do the follow-up.",
     frm="c2-start", ch=2, pins=["random-event-815"], conf="disputed", src=["BBS", "GRS", "VICE", "KN", "SGS"],
     note="All sources agree it raises Health, Stamina and Focus. They disagree on who gets it: VICE says bringing both characters to the final rescue upgrades both (and admits reports conflict); Stealthy Gaming says that is not confirmed. Make a manual save before the facility.")
item(id="circles-of-hell", name="Circles of Hell (defeat Satan)", sec=["character"], type="upgrade", who="either", spoil=False,
     hint="Health boost and a unique shotgun", reward="Permanent rise to maximum Health, plus the Hellspawn Comshot 12 shotgun, a shirt and a tattoo.",
     steps=["At night, go alone to the house in north Port Gellhorn with a red-lit open garage and metal music.",
            "Go between midnight and 1 AM: the only hours every source agrees on.",
            "Talk to the metalheads, stay friendly and ride in their van to the camp.",
            "Stare into the bonfire, then fight through Hell and beat Satan.",
            "Back at camp, take the shotgun leaning on the wooden throne."],
     req="Night only. Go alone: the garage stays shut if your partner is with you.",
     frm="c2-start", ch=2, pins=["easter-egg-005", "unique-weapon-006"], conf="confirmed", src=["BBS", "GRS", "KN", "SGS", "OG6"],
     note="Sources give different time windows (10 PM–4 AM, midnight–4 AM, 10 PM–1 AM), which is why the steps say midnight to 1 AM.")
item(id="experimental-drug", name="Experimental Drug (Mill Station Radar Base)", sec=["character"], type="upgrade", who="either", spoil=False,
     hint="Health boost", reward="Permanent rise to maximum Health.",
     steps=["Go to the Mill Station Radar Base in Grassrivers, Mariana County.",
            "Get inside the facility and deal with the armed guards.",
            "Find the science lab and use the syringe with the Experimental Drug."],
     req="Expect a fight: the base is a hostile gang operation.",
     pins=["easter-egg-230"], conf="confirmed", src=["GRS", "KN", "OG6"])
item(id="final-flush", name="The Final Flush (Dr. Merle)", sec=["character"], type="upgrade", who="either", spoil=False,
     hint="Stamina boost", reward="Permanent rise to maximum Stamina.",
     steps=["Scan a #NOFLUSHERS poster's QR code with the WAiNK app (most guides use the restroom on Corsair Key).",
            "Meet Dr. Merle at Frank's Waffles in Tequesta.",
            "Drive his van to the sewage plant on Gloriana Key and get inside.",
            "Solve the control panel puzzle and flush him.",
            "Before you leave, step into the chamber and flush yourself: skip this and you get no boost."],
     req="Do it solo.", ch=1, pins=["hidden-package-022"], conf="confirmed", src=["BBS", "GRS", "KN", "VICE", "SGS"],
     note="VICE reports you can go back with your other character and repeat the last step to give them the boost too (one source).")
item(id="mushroom-trip", name="Mushroom Trip", sec=["character"], type="upgrade", who="either", spoil=False,
     hint="Stamina boost", reward="Permanent rise to maximum Stamina for whoever eats the package.",
     steps=["Go to the work site on the east shore of Lake Tallaloko, north of Millport.",
            "In the middle shipping container, take the \"???\" package from the workbench.",
            "Finish the hallucination obstacle course and jump off the last ledge."],
     req="Only the character who eats it gets the boost, so pick who.", pins=["random-event-174"], conf="confirmed",
     src=["BBS", "GRS", "KN", "SGS", "OG6"],
     note="When it unlocks is unclear: Beebom says Chapter 1, Stealthy Gaming says sources disagree.")
item(id="kyle-strawberry", name="Kyle's mutated strawberry", sec=["character"], type="upgrade", who="either", spoil=False,
     hint="Stamina boost (disputed) and cash", reward="Stamina boost (permanent per most guides) and $1,000.", pay=1000,
     steps=["In Chapter 2, take the crop-dusting job from the flyer at the Starlet Motel reception.",
            "Finish Kyle's first job at McKittrick Farm, then wait for his text.",
            "Get the chemicals van he needs and park it in his barn.",
            "When he offers the strawberry, choose Eat straight away."],
     req="Chapter 2. Save before his first job: guides warn that if Kyle dies his later jobs can break.",
     miss="red", window="Eat it the moment Kyle offers it: guides say it may not be there later.", ch=2,
     pins=["random-event-105"], conf="disputed", src=["BBS", "GRS", "KN", "SGS", "BB2"],
     note="Beebom, Game Rant and Khel Now call the Stamina boost permanent; Stealthy Gaming reports PowerPyx calls it a temporary boost to all stats.")
item(id="shirley-rum", name="Shirley's rum", sec=["character", "activities"], type="upgrade", who="jason",
     hint="Focus boost (disputed)", reward="A Focus boost (permanent or temporary: disputed). Also opens the Exotic Animals lead and Shirley's scooter job.",
     steps=["As Jason, talk to his neighbour Shirley outside her pink house in Key Lento.",
            "Go to Three Sheets Liquor to the south and ask for Salty Squid Rum.",
            "Bring the bottle back to her."],
     req="Chapter 1, Jason.", miss="red", until="tourist-trap", frm="pipework", ch=1, pins=["random-event-075"],
     conf="disputed", src=["BBS", "SGS", "SGM", "GRS", "GRM", "OG6"],
     note="Missable is agreed (gone once Tourist Trap starts). The boost is not: Beebom and Stealthy Gaming say permanent Focus; Game Rant says it is temporary.")
item(id="iguana-challenge", name="Iguana shooting challenge (the Ecologists)", sec=["character"], type="upgrade", who="either", spoil=False,
     hint="Focus boost", reward="Permanent rise to maximum Focus, plus the wager winnings.",
     steps=["In the woods east of Port Gellhorn, near a road construction site, follow the sound of gunfire.",
            "Talk to the three ecologists and pick up the rifle by the group.",
            "Do the practice round, then accept the cash wager (reported as $250).",
            "Win by shooting the released iguanas: the practice round alone gives nothing."],
     req="Chapter 2 or later. Split Jason and Lucia up first: it only triggers solo.", frm="c2-start", ch=2,
     pins=["random-event-062"], conf="confirmed", src=["BBS", "GRS", "KN", "SGS", "OG6"],
     note="The stake is reported as $250 by most sources; one Beebom guide says $100.")
item(id="project-rumba", name="Project Rumba (brainwashing bunker)", sec=["character"], type="upgrade", who="either", spoil=False,
     hint="Focus boost and a unique pistol", reward="Permanent rise to maximum Focus, plus the Brainwasher 1922 pistol.",
     steps=["Start the President Russo's bunkers questline (Game Rant: talk to the man at the Friends of Freedom landmark in Downtown Vice City).",
            "Find the hidden hatch in the woods and enter 085355 on the keypad on the tree.",
            "Restore power inside and press both hangar buttons.",
            "Make a manual save, then sit in the chair facing the TV and get through the brainwashing loops.",
            "Pick up the Brainwasher 1922 next to the TV."],
     req="Chapter 3 or later.", frm="c3-start", ch=3, pins=["unique-weapon-071", "standout-vehicle-063"], conf="confirmed",
     src=["BBS", "GRS", "SGS", "KN", "OG6"])
item(id="shooting-ranges", name="Shooting range gold medals", sec=["character", "activities"], type="upgrade", who="either", spoil=False,
     hint="Focus boost", reward="A permanent Focus boost for each range where you get gold on every course.",
     steps=["Get a gold medal on every course at Griffin Shooting Range.",
            "Do the same at Rodgers Ranch & Shooting Range.",
            "Each range gives its own boost, so you can do one with Jason and one with Lucia."],
     pins=["shooting-range-001", "shooting-range-008"], conf="reported", src=["VICE", "SGS"],
     note="VICE says this directly; Stealthy Gaming repeats it from GTABase. Only one outlet we read checked it first-hand.")
item(id="meditation-all", name="All meditation spots", sec=["character", "activities"], type="upgrade", who="both", spoil=False,
     hint="Focus boost (disputed)", reward="Reportedly a Focus boost for both Jason and Lucia.",
     steps=["Meditate at every meditation spot (most need a visit as Jason and as Lucia).", "Use the Meditation spot filter on the map to track them."],
     pins=[], pinKind="meditation", conf="disputed", src=["VICE", "SGS"],
     note="VICE says player testing shows a permanent Focus boost for both; Stealthy Gaming says whether it is permanent is still disputed.")
item(id="lucia-steroids", name="Lucia's steroids choice", sec=["character"], type="upgrade", who="lucia",
     hint="Strength choice during a mission", reward="Lucia's Strength goes to 5 out of 5 and her melee hits harder. Her body changes too.",
     steps=["During Making Gainz, a bodybuilder at the gym offers Lucia steroids.",
            "Accept for maximum Strength, or decline to keep her look."],
     req="Only offered once, inside the mission.", miss="red", during="making-gainz", ch=4, conf="reported", src=["BB4", "SGM"],
     note="Stealthy Gaming repeats this from Beebom only. No guide says it can be undone.")

# ===== Weapons and gear
item(id="donnie-38", name="Donnie's H&L .38", sec=["weapons"], type="weapon", who="jason",
     hint="Unique revolver inside a mission", reward="Unique revolver.",
     steps=["During Don Gone, after you deal with the three Aviators, open Donnie's car trunk.", "Take the revolver before the car is destroyed."],
     miss="red", during="don-gone", ch=1, pins=["unique-weapon-039"], conf="confirmed", src=["BB1", "SGM", "OG6"])
item(id="donnie-aviators", name="Donnie's aviator sunglasses", sec=["weapons"], type="gear", who="jason",
     hint="Clothing inside a mission", reward="Aviator sunglasses for your wardrobe.",
     steps=["During Don Gone, while Jason is inside Donnie's trailer, go to the bathroom.", "Pick up the aviators from the shelf by the sink."],
     miss="red", during="don-gone", ch=1, conf="confirmed", src=["BB1", "SGM"],
     note="Stealthy Gaming credits Beebom and Game Rant for this.")
item(id="lucia-sunglasses", name="Lucia's yacht sunglasses", sec=["weapons"], type="gear", who="lucia",
     hint="Clothing inside a mission", reward="New sunglasses for Lucia.",
     steps=["During Day Release, while searching the yacht, go to the middle deck.", "Talk to the couple by the railing near the stairs down."],
     miss="red", during="day-release", ch=1, conf="confirmed", src=["BB1", "SGM"],
     note="Stealthy Gaming credits Beebom and Game Rant for this.")
item(id="lucia-necklace", name="Lucia's necklace", sec=["weapons"], type="gear", who="lucia",
     hint="Jewellery for Lucia, $475", reward="A gold necklace for Lucia and a relationship boost.",
     steps=["After Feng Shui, follow the \"Buy Lucia a Necklace\" objective to The Siren's Chest in south-west Key Lento.",
            "Buy it for $475.",
            "In Chapter 2 the motel manager holds it against the $900 room bill: pay the bill at reception as Lucia to get it back."],
     req="$475, then $900 in Chapter 2.", miss="red", until="tourist-trap", frm="feng-shui", ch=1, pins=["smash-n-grab-001"],
     conf="confirmed", src=["BB1", "BB2", "SGM"],
     note="Stealthy Gaming credits Beebom, Game Rant, GTABase and PowerPyx. Getting it back in Chapter 2 is Beebom only, and she reportedly charges more if you wait.")
item(id="andy-jacket", name="Andy's jacket", sec=["weapons"], type="gear", who="lucia",
     hint="Clothing inside a mission", reward="Andy's jacket for Lucia.",
     steps=["During Home Sweet Home, while Lucia is escaping the police at Jason's house, call Andy for a pickup.", "Reach her without being spotted."],
     miss="red", during="home-sweet-home", ch=1, conf="disputed", src=["BB1", "SGM"],
     note="Beebom's steps; Stealthy Gaming says Game Rant times it differently.")
item(id="rusty-anchor-merch", name="Rusty Anchor merchandise (Ring the Bell!)", sec=["weapons", "activities"], type="gear", who="unknown",
     hint="Exclusive clothing from a side mission", reward="Rusty Anchor T-shirts and a cap you can't otherwise buy.",
     steps=["After Day Release, Cal texts you to meet for drinks: go to The Rusty Anchor.",
            "Finish the side mission Ring the Bell!", "Come back to buy the merch."],
     miss="red", until="swamped", frm="day-release", ch=1, pins=["clothing-pickups-014"], conf="confirmed", src=["BB1", "GRM", "OG6"])
item(id="yard-sale", name="Yard sale clothing", sec=["weapons"], type="gear", who="unknown", spoil=False,
     hint="Clothing pickups", reward="A T-shirt, low-top trainers and glasses.",
     steps=["Visit the yard sale on the map pin during Chapter 1 and pick up the clothes."],
     miss="red", until="tourist-trap", ch=1, pins=["clothing-pickups-002"], conf="reported", src=["OG6"],
     note="Open data only: \"the yard sale is gone after chapter 1\".")
item(id="gutterball-850", name="Gutterball Moreland 850", sec=["weapons"], type="weapon", who="unknown",
     hint="Unique shotgun", reward="Unique pump-action shotgun.",
     steps=["Beebom: during Checking Out an ambush happens at the motel. Take the shotgun from the bed before you leave.",
            "Open data instead places it in a case on the pool table at the Kingpin Bowling operation in Port Gellhorn."],
     miss="orange", during="checking-out", ch=2, pins=["unique-weapon-002"], conf="disputed", src=["BB2", "SGM", "OG6"],
     window="During Checking Out; open data says another one is at the bowling alley.",
     note="Beebom says it's on the motel bed during Checking Out; Open GTA 6 Map places it at the Kingpin Bowling operation. If the bowling copy is real, it isn't lost for good.")
item(id="lucia-hair", name="Lucia's default hairstyle", sec=["weapons"], type="gear", who="lucia",
     hint="A look choice inside a mission", reward="Keeps Lucia's original long wavy hairstyle available.",
     steps=["During New Look at the hair salon, change only Lucia's hair colour if you want to keep her original cut.",
            "Pick a new cut and the original style never shows up in salon menus again."],
     miss="red", during="new-look", ch=2, conf="reported", src=["SGM"],
     note="Only Stealthy Gaming (crediting VGTimes and Game Rant) reports this.")
item(id="monty-1922", name="Monty's 1922", sec=["weapons"], type="weapon", who="lucia",
     hint="Unique pistol inside a mission", reward="Unique pistol.",
     steps=["During The Missing Link, after the fight starts, beat the first enemy.", "Turn straight back to the photo room and pick the pistol up off the floor."],
     miss="orange", during="missing-link", ch=3, pins=["unique-weapon-091"], conf="disputed", src=["BB3", "SGM", "OG6"],
     window="During The Missing Link; open data says you can collect it later.",
     note="Beebom says it's gone once you leave the photo room. Open GTA 6 Map says that if you miss it you can come back later and find it in the backyard by the pool stairs.")
item(id="gil-kalinga", name="Gil's Kalinga .50", sec=["weapons"], type="weapon", who="lucia",
     hint="Unique pistol and cash inside a mission", reward="Unique pistol plus $1,500 cash from the same safe.", pay=1500,
     steps=["During Safe Word, don't quit Lucia's safecracking practice early.", "Finish all the steps and open the safe.", "Take the gun and the cash."],
     miss="red", during="safe-word", ch=3, pins=["unique-weapon-096"], conf="confirmed", src=["BB3", "SGM", "OG6"],
     note="The $1,500 figure comes from Beebom only.")
item(id="bret-rifle", name="Bret's hunting rifle (Killtelligence SM-69)", sec=["weapons", "activities"], type="weapon", who="jason",
     hint="Hunting unlock and a rifle", reward="Unlocks animal hunting and puts the Killtelligence SM-69 in your weapon locker.",
     steps=["As Jason, visit Bret Vogel in Lummox County.", "Do his short first hunting mission."],
     miss="red", until="cartel-heist", ch=3, pins=["unique-weapon-085"], conf="disputed", src=["BB3", "SGM", "OG6"],
     window="Do it by the end of Chapter 3 to be safe.",
     note="Beebom says you lose the hunting unlock after Chapter 3; Stealthy Gaming reports PowerPyx saying every trophy-related quest giver stays after the story.")
item(id="cpd-moreland", name="CPD Moreland 850", sec=["weapons"], type="weapon", who="unknown", spoil=False,
     hint="Unique shotgun inside a secret mission", reward="Unique shotgun.",
     steps=["Get a 1 or 2-star wanted level from the Capri police in the town centre and surrender (the By Invitation Only secret mission).",
            "After breaking out, take the shotgun from the open trunk of a police car to the right of the exit, before you escape."],
     miss="red", window="Only during the By Invitation Only secret mission (Chapter 3).", ch=3, pins=["unique-weapon-097"],
     conf="reported", src=["OG6"])
item(id="pete-kz59", name="Pete's KZ-59 and hangar safe", sec=["weapons"], type="weapon", who="jason",
     hint="Unique rifle and a safe", reward="Unique assault rifle plus the safe's contents.",
     steps=["During Pilot Pete's first job at Sundown Private Airfield, go through the red door into the hangar's back room.",
            "Take the KZ-59 from the table.", "Open the safe in the same room with code 3718 before you leave."],
     miss="red", until="sunset", frm="pool-day", ch=4, pins=["unique-weapon-074"], conf="disputed", src=["BB4", "SGM", "OG6"],
     window="Grab both before you board the plane.",
     note="Beebom lists it as missable; Stealthy Gaming reports GameRiv saying no permanent cut-off is confirmed.")
item(id="jack-sheepe-38", name="Jack Sheepe H&L .38", sec=["weapons"], type="weapon", who="unknown", spoil=False,
     hint="Unique revolver to buy", reward="A red-and-white unique revolver.",
     steps=["Visit the Ammu-Nation shown on the map (Beebom: Biff's Gun Supply in Millport).", "Buy it for $2,260."],
     req="$2,260.", miss="red", until="sunset", ch=4, pins=["unique-weapon-045"], conf="reported", src=["BB4", "SGM", "OG6"],
     note="Open data confirms it's sold only at one Ammu-Nation; that it's missable after Chapter 4 is Beebom only.")
item(id="dwnply-k17", name="DWNPLY's K17", sec=["weapons"], type="weapon", who="unknown",
     hint="Unique pistol inside a mission", reward="Unique pistol.",
     steps=["During Headliners, after the fight, say you want to stay in the club.",
            "Go past the DJ booth into the storage room left of the stairs, then through the next door: the gun is on the floor."],
     miss="red", during="headliners", ch=4, pins=["unique-weapon-092"], conf="reported", src=["OG6"])
item(id="francisco-lmg", name="Francisco's LMG 6", sec=["weapons"], type="weapon", who="jason",
     hint="Unique machine gun inside a mission", reward="Unique machine gun with optics and attachments (can't be modified).",
     steps=["Near the end of VCIA Takedown, when you switch to Jason by the crashed truck, look at the ground.",
            "Pick up the LMG before getting into the getaway van."],
     miss="red", during="vcia-takedown", ch=4, pins=["unique-weapon-093"], conf="confirmed", src=["BB4", "OG6"])
item(id="novak-watch", name="Novak Laurent watch (Robbed Naked Man)", sec=["weapons"], type="gear", who="unknown", spoil=False,
     hint="Luxury watch from a random event", reward="A Novak Laurent Haute Grandeur luxury watch.",
     steps=["Help Gene, the naked man: chase off the women, drive him home.", "Cover for him with his wife by saying you're an old client."],
     miss="red", window="One-time random event.", pins=["random-event-136"], conf="reported", src=["OG6"],
     note="Open data says the watch is otherwise missable.")

# ===== Vehicles
item(id="vanessa-growler", name="Vanessa's Growler and the Del Rio Boulevard garage", sec=["vehicles", "property"], type="vehicle", who="both",
     hint="A free car and a free garage", reward="A pink Pfister Growler (Beebom: worth about $22,660) and a free garage in La Perle.",
     steps=["In the Bayside apartment, find the laptop password clues: the memorial photo, the bedroom notepad and the back of that notepad.",
            "Unlock Vanessa's laptop and read her messages to get the garage code (92665).",
            "In La Perle, walk past the motel next to Aline's Thrift Store and Auntie's Place to the garage with a bow drawn by the door.",
            "Enter the code and drive the Growler out to register it for free."],
     miss="red", until="cartel-heist", frm="c3-start", ch=3, pins=["safehouse-007", "standout-vehicle-112"], conf="confirmed",
     src=["BB3", "GRM", "SGM", "OG6"])
item(id="felipe-bad-driver", name="Bad Driver! ($20,000 or Felipe's Impaler)", sec=["vehicles", "activities"], type="activity", who="unknown",
     hint="Cash or a car from a side mission", reward="Kill Felipe: $20,000. Spare him: his black '80s Impaler (register it for $1,050). Not both.", pay=20000,
     steps=["After Party Hard, Andrea asks you to find Felipe: go to the marked bar in Millport.",
            "Chase him into the woods and catch him.",
            "Make a manual save, then choose: kill him for $20,000, or spare him.",
            "If you spare him, do Collect Felipe's Gift at the chapel near Lost Heaven cemetery to get the car."],
     miss="red", until="power-play", frm="party-hard", ch=4, pins=["vehicle-spawn-335"], conf="confirmed", src=["BB4", "GRM", "SGM", "OG6"])
item(id="status-auto-cars", name="Free cars from Status Auto Imports", sec=["vehicles"], type="vehicle", who="both",
     hint="One free car each", reward="One car for Jason and one for Lucia, from a Comet S2, '88 Comet, Baller STD, Carbonizzare or Camacho.",
     steps=["When the Y Hotel concierge sends you to Status Auto Imports in Bayside, talk to Rob and mention Valentina.",
            "Pick one car for Jason and one for Lucia. Both go to your garage."],
     miss="red", until="sunset", frm="company-cars", ch=4, pins=["car-dealership-001"], conf="reported", src=["BB4", "SGM"],
     window="Beebom says early Chapter 4; the exact cut-off isn't published.",
     note="Beebom only (Stealthy Gaming marks it one source).")
item(id="draquon-sfb", name="Dre'Quan's Nagasaki SFB 1000", sec=["vehicles"], type="vehicle", who="unknown",
     hint="A free motorbike", reward="A Nagasaki SFB 1000 racing bike (register it for $3,150).",
     steps=["After you save Dre'Quan during the photo shoot, look for Draquon's Gift on the map.",
            "It's in the alley behind the body shop in La Perle."],
     miss="red", until="sunset", frm="photo-shoot", ch=4, conf="reported", src=["BB4", "SGM"],
     note="Beebom only. Open data has SFB 1000 bikes elsewhere but not this gift, so there's no map spot.")
item(id="hustler-32", name="'32 Hustler (Dubious Provenance)", sec=["vehicles"], type="vehicle", who="unknown",
     hint="A classic car from a side story", reward="A '32 Vapid Hustler you can keep or sell.",
     steps=["Finish all three parts of Dubious Provenance (see its card in Activities).", "The car is in Halifax's storage unit."],
     miss="red", until="cartel-heist", frm="dubious", ch=3, pins=["vehicle-spawn-180"], conf="confirmed", src=["BB3", "OG6", "GRM"])
item(id="cheetah-1010", name="1010 Cheetah and its garage", sec=["vehicles", "property"], type="vehicle", who="unknown",
     hint="A free car and garage", reward="A unique Cheetah and a free garage.",
     steps=["In Chapter 3, check your phone for the social media post that leads to it.",
            "Open data: the car appears in a garage after all 5 of the 1010 murals are found."],
     miss="red", window="Chapter 3: the post disappears after a while.", ch=3, pins=["vehicle-spawn-030"], conf="reported", src=["GRM", "OG6"],
     note="Game Rant says it's missable; Open GTA 6 Map describes the mural route but not a deadline.")
item(id="ue-boat", name="Ultimate Edition boat", sec=["vehicles"], type="vehicle", who="unknown",
     hint="Edition bonus vehicle", reward="A bonus boat at Washington Beach.",
     steps=["Ultimate Edition only: check Washington Beach during Chapter 4 and take the boat."],
     req="GTA VI Ultimate Edition.", miss="red", until="sunset", ch=4, conf="reported", src=["BB4", "SGM"],
     note="Stealthy Gaming credits Beebom and Metaforge; we read only Beebom directly.")

# ===== Properties and business income
item(id="pete-deliveries", name="Pilot Pete's jobs", sec=["property"], type="cash", who="jason",
     hint="Big cash jobs", reward="$12,000 for the first job, then about $20,000 per delivery run.", pay=20000,
     steps=["After Pool Day, Pete contacts Jason: do The Last Mile at Sundown Private Airfield.",
            "Finish his follow-up job.", "Do his delivery runs before each in-game deadline."],
     miss="red", until="sunset", frm="pool-day", ch=4, pins=["unique-weapon-074"], conf="reported", src=["BB4", "SGM"],
     note="Beebom only. The pin is the hangar where his first job happens.")
item(id="yasmani-vaults", name="Yasmani's bank vault jobs", sec=["property"], type="cash", who="both",
     hint="The biggest cash jobs", reward="Eight vaults paying roughly $65,000 to $205,000 each.", pay=205000,
     steps=["After VCIA Takedown, go to Café Orquídea in Ocean Beach and sit by the window.",
            "Tail the security van and its guard into the bank.", "Loot the vault, deposit boxes and the manager's safe, then hand the marked bills to Yasmani.",
            "Pay him for more van schedules, or follow vans yourself."],
     req="The dye pack jammer from Chapter 3.", miss="red", until="sunset", frm="vcia-takedown", ch=4, pins=["cafe-takeout-089"],
     conf="disputed", src=["BB4", "SGM"],
     note="Beebom lists them as a Chapter 4 missable; Stealthy Gaming reports GameRiv and PowerPyx saying the vaults stay available after the story. Payout figures are Beebom only.")
item(id="family-savings", name="Family savings targets", sec=["property"], type="cash", who="both", spoil=False,
     hint="Interest and permanent discounts", reward="Interest payments; at $500,000 you get 20% off Ride Meets, 20% off garages and 10% off libraries.",
     steps=["Move money into family savings in the BuckMe app.", "Reach the $500,000 target for the discounts; the next target is $1 million.",
            "Before Chapter 4 ends, move money into savings: your checking account is frozen at the end of the chapter."],
     conf="reported", src=["BB4"], note="Beebom only.")

# ===== Activities with permanent rewards
item(id="race-yago", name="Race Against Yago", sec=["activities"], type="activity", who="jason",
     hint="A timed race and cash", reward="$3,800 and Yago's last mission.", pay=3800,
     steps=["A few in-game days after Join a Street Race and Bumper to Bumper, an hourglass icon appears in Vice City.",
            "Go there as Jason and win the race."],
     miss="red", until="cartel-heist", ch=3, conf="confirmed", src=["BB3", "GRM"],
     window="Hourglass job: it disappears if you wait too long.",
     note="The $3,800 figure is Beebom only. Beebom warns a missed race can stall Yago's Strangers and Freaks progress; PowerPyx (via Stealthy Gaming) disagrees.")
item(id="shayna-call", name="This Is a Free Call From… (Shayna)", sec=["activities"], type="activity", who="lucia",
     hint="A timed job and cash", reward="About $1,200 if you negotiate, or goods worth about $5,000–$6,500 if you fight.", pay=1200,
     steps=["After Lawyer Up, play as Lucia and drive near Hamlet in Vice-Dale County.",
            "When Shayna messages, pick her up at the prison and drive her to Raph's house in Southside.",
            "Deal with the three gang members who turn up."],
     miss="red", until="sunset", frm="lawyer-up", ch=4, pins=["random-event-849"], conf="confirmed", src=["BB4", "GRM", "SGM"],
     window="Hourglass job: it expires if you leave it.",
     note="Game Rant says it can also show up in Chapter 3. Amounts are Beebom only.")
item(id="dubious-provenance", name="Dubious Provenance parts 2 and 3", sec=["activities"], type="activity", who="unknown",
     hint="A side story with loot", reward="About $2,500 in cash and jewellery, the '32 Hustler, and Halifax's watch if you accept his offer.", pay=2500,
     steps=["Start at Evelyn Andrews Antiques in Capri.",
            "Accept Halifax's offer (you get his watch), or decline and phone him later in Chapter 3.",
            "In part 2, trust Halifax at the motel.", "In part 3, empty the storage container."],
     miss="red", until="cartel-heist", frm="dubious", ch=3, pins=["vehicle-spawn-180"], conf="confirmed", src=["BB3", "GRM", "OG6"],
     note="Loot value is Beebom only. Game Rant warns that giving the statue to Halifax makes you miss a later mission.")
item(id="boobies-bricks", name="Boobie's Bricks", sec=["activities"], type="cash", who="unknown",
     hint="Cash inside a mission", reward="$3,500 and a Professional bonus.", pay=3500,
     steps=["During Bricked Up, before leaving the first room, take the red bag of drugs at the end of the table."],
     miss="red", during="bricked-up", ch=3, conf="reported", src=["BB3", "SGM"], note="Beebom only.")

# ===== Missables that aren't upgrades (checklist only)
item(id="jason-cash", name="Jason's carried cash and car", type="cash", who="jason",
     hint="Money you'll lose", reward="Spend or bank your cash: it goes when the chapter ends.",
     steps=["Before Tourist Trap, spend the cash you carry or deposit it.", "Game Rant: Jason's $5,000 rainy-day fund at his house and money in his mailbox stay."],
     miss="red", until="tourist-trap", ch=1, conf="confirmed", src=["BB1", "GRM", "SGM"])
item(id="meditation-jason-house", name="Meditation with Lucia at Jason's house", type="activity", who="both",
     hint="A meditation spot", reward="Counts towards the meditation spots.",
     steps=["After Down to Earth, talk to Lucia at Jason's house until she says she's going to meditate.",
            "Accept when she asks you to join."],
     miss="orange", until="tourist-trap", frm="down-to-earth", ch=1, pins=["meditation-002", "meditation-011"], conf="confirmed",
     src=["BB1", "GRM", "SGM", "OG6"],
     window="Until Tourist Trap here; if missed, a replacement spot opens in Kelly County in Chapter 2.",
     note="Game Rant and Open GTA 6 Map both describe the Kelly County replacement. Beebom warns it may affect the Positive Mental Attitude trophy; PowerPyx and Game Rant (via Stealthy Gaming) say it doesn't.")
item(id="jason-house-books", name="Books and magazines at Jason's house", type="collectible", who="unknown",
     hint="Collectibles in a safehouse", reward="Magazines and books for the collection.",
     steps=["Before Tourist Trap, collect and read the books and magazines inside Jason's house."],
     miss="orange", until="tourist-trap", ch=1, pins=["magazine-040", "magazine-041", "magazine-045", "magazine-026", "magazine-027"],
     conf="disputed", src=["BB1", "GRM", "SGM", "OG6"],
     window="Until Tourist Trap here; Game Rant says such collectibles move elsewhere later.",
     note="Open data marks two of them \"only available chapter 1\"; Game Rant says books and magazines move to new spots after a chapter ends. You only need 30 of 34 for completion (Beebom).")
item(id="macizo-cigars", name="Macizo cigars", type="collectible", who="jason",
     hint="A free pickup inside a mission", reward="Three Macizo cigars.",
     steps=["At the end of Pipework, Mandy throws the cigar box into her yard: pick it up."],
     miss="red", during="pipework", ch=1, conf="reported", src=["BB1", "SGM"], note="Beebom only.")
item(id="lost-drugs", name="Find the Lost Drugs", type="cash", who="unknown",
     hint="A side job for cash", reward="Bonus cash when you sell the four packages.",
     steps=["After Down to Earth, find the four drug packages around Mariana County.", "Sell them at a fence."],
     miss="red", until="tourist-trap", frm="down-to-earth", ch=1, conf="reported", src=["BB1"], note="Beebom only.")
item(id="donnie-fence", name="Donnie's trailer fence", type="cash", who="unknown",
     hint="A better-paying fence", reward="Better early prices than the other fence.",
     steps=["Sell stolen goods at Donnie's trailer before Swamped."],
     miss="red", until="swamped", ch=1, conf="reported", src=["BB1"], note="Beebom only.")
item(id="wyman-dominator", name="Fix Wyman's Dominator", type="activity", who="unknown",
     hint="A motel encounter", reward="An optional encounter (no reward is listed).",
     steps=["While staying at the Starlet Motel, find Wyman in the parking lot.", "Rev the engine while he adds the racing fuel."],
     miss="red", until="checking-out", ch=2, pins=["safehouse-003"], conf="reported", src=["BB2", "SGM"], note="Beebom only.")
item(id="motel-collectibles", name="Starlet Motel cards and magazines", type="collectible", who="unknown",
     hint="Collectibles in a safehouse", reward="Three collectible cards and two magazines.",
     steps=["Card on the fridge door in the common area.", "Card on top of the washing machine in the laundry room.",
            "Card beside the toilet in the motel office bathroom.", "Magazines on the reception desk and the cafeteria counter."],
     miss="orange", until="checking-out", ch=2,
     pins=["card-los-santos-corkers-033", "card-vice-city-narcos-029", "card-delights-002", "card-vice-city-narcos-028"],
     conf="confirmed", src=["BB2", "SGM", "GRM", "OG6"],
     window="Until Checking Out here; some have second copies elsewhere.",
     note="Open GTA 6 Map lists second spots for some of these cards, such as the lifeguard hut for Bryson Powers.")
item(id="delights-pool", name="Delights Cabaret pool game", type="activity", who="unknown",
     hint="Opens a small side mission", reward="Unlocks a small side mission.",
     steps=["After Afternoon Delight, go back to Delights Cabaret and play pool against an opponent."],
     miss="red", until="checking-out", frm="afternoon-delight", ch=2, pins=["nightclub-002"], conf="reported", src=["BB2", "SGM"],
     note="Stealthy Gaming credits Beebom and egamers.io; we read only Beebom directly.")
item(id="vicki-dance", name="Vicki's private dance", type="activity", who="unknown",
     hint="A one-off club scene", reward="A one-off scene.",
     steps=["Go back to Delights straight after Girl's Trip."],
     miss="red", frm="girls-trip", until="checking-out", ch=2, pins=["nightclub-002"], conf="reported", src=["GRM"],
     window="Only straight after Girl's Trip.", note="Game Rant only.")
item(id="bayside-magazines", name="Bayside apartment magazines", type="collectible", who="unknown",
     hint="Collectibles in a safehouse", reward="Two books for the collection.",
     steps=["Bathroom, next to the tub.", "Living room, on the table in front of the TV."],
     miss="orange", until="cartel-heist", ch=3, pins=["magazine-056", "magazine-057"], conf="disputed", src=["BB3", "SGM", "GRM", "OG6"],
     window="Until The Cartel Heist here; copies exist elsewhere.",
     note="Beebom calls them exclusive to the apartment, but Open GTA 6 Map lists other copies of both books around Leonida.")
item(id="y-hotel-cars", name="Y Hotel driveway cars", type="vehicle", who="unknown",
     hint="Valuable cars to steal", reward="High-end cars, several worth over $10,000.",
     steps=["Before Chapter 3 ends, go to the Y Hotel in Vice Beach and steal the cars parked in the driveway."],
     miss="red", until="cartel-heist", ch=3, pins=["safehouse-005"], conf="reported", src=["BB3", "SGM"], note="Beebom only.")
item(id="mall-rats-gloves", name="Black gloves from the Mall Rats job", type="gear", who="unknown",
     hint="Clothing from a side job", reward="Black gloves (the game doesn't sell gloves).",
     steps=["During Billy's Chapter 3 robbery job, save the robbery outfit in a changing room before the mission takes it back."],
     miss="red", until="cartel-heist", ch=3, conf="reported", src=["SGM"], note="Stealthy Gaming, crediting VICE.")

# ---------------------------------------------------------------- checks + write
def main(out):
    markers = {m["id"] for m in json.load(open(os.path.join(out, "markers.json")))}
    ids, problems = set(), []
    secs = {s["key"] for s in SECTIONS}
    for it in ITEMS:
        if it["id"] in ids: problems.append("duplicate " + it["id"])
        ids.add(it["id"])
        for p in it["pins"]:
            if p not in markers: problems.append(f"{it['id']}: unknown pin {p}")
        for k in ("until", "during", "from"):
            if it[k] and it[k] not in ORDER: problems.append(f"{it['id']}: unknown {k} {it[k]}")
        for s in it["src"]:
            if s not in SOURCES: problems.append(f"{it['id']}: unknown source {s}")
        for s in it["sec"]:
            if s not in secs: problems.append(f"{it['id']}: unknown section {s}")
        if it["conf"] not in ("confirmed", "reported", "disputed"): problems.append(it["id"] + ": bad conf")
        if it["miss"] not in (None, "red", "orange"): problems.append(it["id"] + ": bad miss")
        if it["conf"] == "confirmed":  # need two directly read outlets besides Stealthy
            direct = {s[:2] if s.startswith(("BB", "GR")) else s for s in it["src"] if not s.startswith("SG")}
            credited = "credit" in it["note"] or "Stealthy Gaming credits" in it["note"]
            if len(direct) < 2 and not credited: problems.append(it["id"] + ": confirmed needs two outlets")
        if it["conf"] == "disputed" and not it["note"]: problems.append(it["id"] + ": disputed needs a note")
        if it["miss"] and not (it["until"] or it["during"] or it["window"]): problems.append(it["id"] + ": missable needs a window")
        if not it["sec"] and not it["miss"]: problems.append(it["id"] + ": neither card nor missable")
        it["checked"] = CHECKED
    if problems:
        print("\n".join(problems)); sys.exit(1)
    story = {"checked": CHECKED, "sources": ["BBM", "GRM", "SGM"], "milestones": MILESTONES}
    data = {"checked": CHECKED, "sections": SECTIONS, "sources": {k: {"name": v[0], "url": v[1]} for k, v in SOURCES.items()}, "items": ITEMS}
    json.dump(story, open(os.path.join(out, "story.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    json.dump(data, open(os.path.join(out, "upgrades.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    by = lambda f: {k: sum(1 for i in ITEMS if f(i, k)) for k in ("red", "orange", None)}
    print(f"{len(ITEMS)} items, {len(MILESTONES)} story points")
    for s in SECTIONS: print(f"  {s['name']}: {sum(1 for i in ITEMS if s['key'] in i['sec'])} cards")
    print("  missable:", by(lambda i, k: i["miss"] == k))
    print("  confidence:", {c: sum(1 for i in ITEMS if i["conf"] == c) for c in ("confirmed", "reported", "disputed")})

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "app/data")
