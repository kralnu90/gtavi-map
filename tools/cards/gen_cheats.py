"""Cheat deck. Codes cross-checked 18 Dec 2026: every main-deck sequence matched
exactly on gtaside.com, gtaboom.com, guiasgta6.com, chatexploded.com and gta6.mgame.gg
(howtoplayhub.com also matched the subset it lists). Effect text is our own wording;
unlock requirements are the facts as the sources state them."""
import json, sys
CHECKED = "2026-12-18"
SRC = ["gtaside.com", "gtaboom.com", "guiasgta6.com", "chatexploded.com", "gta6.mgame.gg"]
# name, category, effect (own words), unlock, sequence
C = [
("$250,000","Player","Puts $250,000 in your pocket. The only money cheat.","Finish the story","URDLULDR"),
("Drunk","Player","You and your partner are instantly drunk.","Spend $2,500 on alcohol","ULRUULRULR"),
("Raise Heat Level","Player","Raises your heat across the whole map.","Lose a 3-star Wanted level 25 times","LDRDUDU"),
("Raise Wanted Level","Player","Adds Wanted stars.","Lose a 3-star Wanted level 50 times","LDRDURU"),
("Unlimited Focus","Player","Focus never drains.","Finish the story","DUUDUDUDUR"),
("No Fall Damage","Player","Falling no longer hurts.","Survive a 40-foot (12 m) freefall 20 times","DUUUUUUUD"),
("Parachute","Player","Adds a parachute to your loadout.","Complete 50 skydives or BASE jumps from 300 ft or higher","RULURULUR"),
("Body Armor","Player","Adds body armor to your loadout.","Complete 100 workouts","DULUUUUUDD"),
("Repair Vehicle","Player","Fixes the vehicle you're in.","Win 10 races at Gellhorn Raceway, Thrillbilly Mud Club and Boone Speedway","RDDRDRRD"),
("Unlimited Nitrous","Player","Nitrous and fuel never run out.","Complete 50 stunt jumps","RDDRDRRL"),
("Max Ammo","Combat","Tops up every weapon you carry.","Win 25 bronze-or-better shooting range medals","DURDLLUUDL"),
("Infinite Ammo","Combat","Ammo never runs out.","Win 25 silver-or-better shooting range medals","DURDLLUDDD"),
("No Reload","Combat","Infinite ammo with no reloading.","Win 25 gold shooting range medals","DURDLLUDDU"),
("All Explosive Weapons","Combat","Gives every explosive weapon with full ammo.","Throw 100 grenades","RULURULUL"),
("Incendiary Ammo","Combat","Your bullets set targets alight.","Burn 100 enemies with fire damage","DURDLDURDD"),
("Exploding Bottles","Combat","Any bottle you damage explodes.","Throw 100 molotovs","DULLRDDUL"),
("Explosive Shotgun","Combat","Gives a shotgun (Mason & Keen Shortstraw) firing explosive shells.","Hit 100 enemies with explosive damage","DURDLDURDL"),
("Hauners H-AT","Combat","Adds the Hauners H-AT launcher to your loadout.","Blow up 100 vehicles","RULURULUU"),
("Attack Force","Combat","Shots and punches launch people.","Finish the story","DULLRDDUD"),
("Exploding Balls","Combat","Sports balls explode on impact.","Hit 20 enemies with explosive damage","DULLRDDUR"),
("Vehicle Force","Combat","People your vehicle hits fly into the air.","Kill 25 enemies with a vehicle","DULLRDLUD"),
("Interstate Ambulance","Spawn Vehicle","Spawns an ambulance.","Discover the Interstate Ambulance (Progress menu)","LURDLRRR"),
("Airboat 09","Spawn Vehicle","Spawns an airboat.","Complete 5 survival challenges","LURDLDUR"),
("Bravado Banshee","Spawn Vehicle","Spawns a Banshee sports car.","Complete all combat challenges","LURDLRUL"),
("Tuff BMX","Spawn Vehicle","Spawns a BMX bike.","Complete 5 fitness challenges","LURDLLUR"),
("Maibatsu Boomazoom","Spawn Vehicle","Spawns a Boomazoom.","Complete 5 shopping challenges","LURDLLUL"),
("Nagasaki Carbon RS","Spawn Vehicle","Spawns a Carbon RS motorbike.","Complete all exploration challenges","LURDLLUU"),
("'65 Vapid Dominator","Spawn Vehicle","Spawns a classic '65 Dominator.","Complete all fitness challenges","LURDLRLR"),
("Progen Emerus","Spawn Vehicle","Spawns an Emerus supercar.","Complete all vehicle challenges","LURDLRUR"),
("Inflatable Flamingo","Spawn Vehicle","Spawns an inflatable flamingo.","Destroy 50 cocaine flamingos","LURDLDUD"),
("MTL Pumper","Spawn Vehicle","Spawns a fire truck.","Discover the MTL Pumper (Progress menu)","LURDLRRU"),
("Vapid Stanier G2 Taxi","Spawn Vehicle","Spawns a taxi.","Complete 5 sports challenges","LURDLRRL"),
("Hauners P-996 Lazer","Spawn Vehicle","Spawns a fighter jet.","Complete every challenge","LURDLUUD"),
("HVY Bulldozer","Spawn Vehicle","Spawns a bulldozer.","Discover the HVY Bulldozer (Progress menu)","LURDLRRD"),
("Lapwing Mallard","Spawn Vehicle","Spawns a Mallard plane.","Complete 5 vehicle challenges","LURDLUUU"),
("Brimstone Golfer","Spawn Vehicle","Spawns a golf cart.","Complete all sports challenges","LURDLRUD"),
("Hauners Rhino Tank","Spawn Vehicle","Spawns a tank.","Complete all survival challenges","LURDLRLU"),
("Maibatsu Sanchez","Spawn Vehicle","Spawns a Sanchez dirt bike.","Complete 5 criminal challenges","LURDLLRU"),
("Nagasaki Sea Sparrow","Spawn Vehicle","Spawns a Sea Sparrow helicopter.","Complete 5 exploration challenges","LURDLUUR"),
("Speeder 700 GT","Spawn Vehicle","Spawns a Speeder boat.","Complete 5 combat challenges","LURDLDUU"),
("Truffade Thrax","Spawn Vehicle","Spawns a Thrax hypercar.","Complete all shopping challenges","LURDLRUU"),
("Western Zombie Bobber","Spawn Vehicle","Spawns a Zombie Bobber motorbike.","Complete all criminal challenges","LURDLLUD"),
("Move Time Forward","Environment","Jumps the clock forward.","Find 10 luxury watches","DRUDRUU"),
("Pause Time of Day","Environment","Freezes the clock.","Find 20 luxury watches","DRUDRUL"),
("Cycle Weather","Environment","Switches to the next weather type.","Finish the story","DRUDRUR"),
("Golden Hour","Screen Filter","Golden tint, widescreen look.","Spend 4 hours holding hands with your partner","DDURRULLUU"),
("Powdered Sugar","Screen Filter","White world with sparkly highlights.","Scan all the space debris with WAiNK","DDURRULLUR"),
("Pinhole","Screen Filter","Pinhole-camera look.","Clear 25 gang operations with your partner","DDURRULLUD"),
("Neon Jungle","Screen Filter","Neon highlights everywhere.","Discover all 16 Girlypop vehicles","DDURRULLUL"),
("Yesteryear","Screen Filter","Black-and-white old-TV look.","Discover the Ridgway","DDURRULLRU"),
("Cataclysm","Screen Filter","Murky, smoky world.","Discover Martha's Vamos (Progress menu)","DDURRULLRR"),
("Videotape","Screen Filter","Old videotape look.","Complete 50 activities with your partner","DDURRULLRD"),
("Dark Mirror","Screen Filter","Upside-down, dark picture.","Make $500,000 selling vehicles","DDURRULLRL"),
("Migraine","Screen Filter","Blurred, warped picture.","Survive 6 minutes at a 6-star Wanted level","DDURRULLDU"),
("Dollhouse","Screen Filter","Bright colours, narrow picture.","Spend 8 hours with your partner","DDURRULLDR"),
("Bubblegum","Screen Filter","Purple and yellow with sparkles.","Find all 24 Vice City Flamingos cards","DDURRULLDD"),
("Fast Forward","Screen Filter","Motion blur and racing clouds.","Complete 50 meditations","DDURRULLDL"),
("Fisheye","Screen Filter","Fisheye lens.","Catch 100 fish","DDURRULLLU"),
("Faded Glory","Screen Filter","Old colour-TV look.","Rob 50 stores with your partner","DDURRULLLR"),
("Pixel Art","Screen Filter","Pixelated picture.","Make $250,000 selling collectibles","DDURRULLLD"),
("Hellscape","Screen Filter","Red and orange with heat haze.","Steal 100 police vehicles","DDURRULLLL"),
]
DISAGREE = {
 "$250,000": "gtaboom.com says the unlock is 'make $250,000 from fenced goods'; gta6.mgame.gg reports Insider Gaming also lists a separate challenge. Most guides say finishing the story is enough.",
 "Unlimited Focus": "gtaboom.com says 'get 100 headshot kills'. Most guides say finishing the story is enough.",
 "Attack Force": "gtaboom.com says 'kill or knock out 100 enemies with melee'. Most guides say finishing the story is enough.",
 "Cycle Weather": "gtaboom.com (and, per gta6.mgame.gg, Insider Gaming and PC Guide) say you must also reveal the whole map. If it doesn't work after the credits, uncover the map.",
 "Hauners Rhino Tank": "Some lists (PowerPyx, per gta6.mgame.gg and guiasgta6.com) give the Lapwing Mallard's code by mistake. The code shown matches the five sources checked.",
 "All Explosive Weapons": "Insider Gaming (per gta6.mgame.gg) gave the Parachute code here. The code shown matches the five sources checked.",
}
ENTRY = {"ps5": "Press Up on the D-pad to take out the phone. On the phone's home screen, hold L1 + R1, then press the arrows.",
         "xbox": "Press Up on the D-pad to take out the phone. On the phone's home screen, hold LB + RB, then press the arrows."}
WARN = "While any cheat is on, the game stops saving and trophies/achievements stop for that session. Quit without saving and reload to go back to normal. Cheats only work after the story is finished and the cheat is unlocked in Progress → Cheats."
cards = []
for name, cat, eff, unl, seq in C:
    cid = "cheat-" + "".join(ch for ch in name.lower().replace(" ", "-") if ch.isalnum() or ch == "-").strip("-")
    cards.append(dict(id=cid, deck="cheats", title=name, category=cat, effect=eff, unlock=unl, sequence=list(seq),
                      entry=ENTRY, warning=WARN, disagreement=DISAGREE.get(name),
                      confidence="verified" if name not in DISAGREE or name in ("Hauners Rhino Tank", "All Explosive Weapons") else "code verified; unlock disputed",
                      status="verified" if name not in ("$250,000", "Unlimited Focus", "Attack Force", "Cycle Weather") else "disputed-unlock",
                      sources=SRC, checked=CHECKED, spoiler=0))
cards.append(dict(id="cheat-super-jump", deck="cheats", title="Super Jump", category="Player",
                  effect="Reportedly: jump much higher with no fall damage.", unlock="Reportedly: jump a vehicle 15 m+ over a drawbridge 50 times",
                  sequence=list("DUUDUDUDUU"), entry=ENTRY, warning=WARN, status="disputed", confidence="disputed",
                  disagreement="Only gtaboom.com and chatexploded.com list this (they count 62 cheats). gtaside.com, guiasgta6.com and gta6.mgame.gg list 61 and don't include it; mgame says no other guide it checked has it. It may not exist.",
                  sources=["gtaboom.com", "chatexploded.com"], checked=CHECKED, spoiler=0))
intro = dict(id="cheat-howto", deck="cheats", kind="info", title="How cheats work", spoiler=0, sources=SRC, checked=CHECKED, confidence="verified",
             front="Story first, then each cheat has its own challenge.",
             back="• The Cheats list appears in Progress → Cheats only after the final mission.\n• Each cheat then needs its own challenge (or finishing the story).\n• PS5: phone out (D-pad Up), hold L1 + R1, enter arrows.\n• Xbox: phone out (D-pad Up), hold LB + RB, enter arrows.\n• Any cheat stops saving and trophies/achievements for the session. Save first, play, then quit without saving.\n• Sources disagree on 61 vs 62 cheats: 61 are cross-checked here; 'Super Jump' is marked Disputed.")
json.dump([intro] + cards, open(sys.argv[1], "w"), ensure_ascii=False, indent=0)
print(len(cards), "cheat cards")
