"""Tips & Tricks deck, written in our own words. Checked 18 Dec 2026 against
neonquestlog.com beginner tips (N; itself built from GameSpot + Polygon hands-on guides,
updated 14 Dec 2026) and gta6soft.com beginner tips (G; 'at least two reliable post-launch
guides', checked 20 Nov 2026). Both sources agree => verified; one source => reported."""
import json, sys
N = "neonquestlog.com/gta-6/beginner-tips"
G = "gta6soft.com/guides/gta-6-beginner-tips"
CHECKED = "2026-12-18"
T = []
def tip(id, cat, title, situation, todo, why, watch="", src=(N, G), spoiler=0):
    T.append(dict(id="tip-" + id, deck="tips", title=title, category=cat, situation=situation, todo=todo, why=why, watch=watch,
                  spoiler=spoiler, confidence="verified" if len(src) > 1 else "reported", sources=list(src), checked=CHECKED))

tip("save-slots", "Saving", "Save by hand, once per chapter", "Starting a new chapter, or ending a play session.",
    "Pause → Game → Save Game (not possible mid-mission). Keep one save at the start of every chapter plus a rolling one.",
    "There is no mission replay or chapter select, and the single autosave keeps overwriting itself. 15 manual slots are there for this.",
    "Old safehouses and some conversations can't be revisited later without an older save.")
tip("post-prologue", "Saving", "Save right after the prologue", "You've just reached Jason's house for the first time.",
    "Make a manual save there.", "The intro is long and can't be skipped, so a new playthrough can start from this save.", src=(N,))
tip("cash-death", "Money", "Cash in your pocket is lost when you're Wasted or Busted", "You're carrying a lot of cash or loot bags.",
    "Drop cash under the loose floorboards in Jason's bedroom whenever you pass. Sell loot bags at a fence soon after a job.",
    "Dying or being arrested wipes the cash you carry. Loot left in a car trunk can go if the car is impounded.",
    "Trunks are only semi-safe.")
tip("bank", "Money", "Open a bank account when the story gives you one", "After the Chapter 1 story mission that unlocks the BuckMe app.",
    "Deposit at ATMs and keep only pocket money on you.", "Banked money isn't lost on death.", src=(G,), spoiler=1)
tip("ch1-money", "Money", "Don't grind for money in Chapter 1", "You're tempted to farm cash early.",
    "Spend only on what you need now (a suppressor is a good buy). Save big plans for later chapters.",
    "Early story moments drain both characters' bank accounts and you can't stop it.", src=(N,), spoiler=1)
tip("early-money", "Money", "Safe early money", "You need cash without much risk.",
    "Do Kenton's dive jobs (via Brian), side missions, and small store stick-ups. Bank the money afterwards.",
    "Dives and side missions pay steadily; stick-ups are easy but pay little.", src=(G,))
tip("fences", "Money", "Sell loot to the right fence", "You've got jewellery, narcotics or marked bills.",
    "Check which fence specialises in what you're carrying. Keep using the same fences.",
    "Each fence pays more for their speciality, and regulars offer pick-ups and better cuts.", src=(N,))
tip("banks-later", "Crime", "Leave banks and loan stores alone until Chapter 3", "You spot a bank on the map early on.",
    "Stick to stores. Come back once the story gives you a dye-pack jammer.", "Their cash carries dye packs until then.")
tip("plan-robbery", "Crime", "Plan a robbery from the map icon", "Before walking into a store to rob it.",
    "Check the icon's take and security level. Solo is fine for low security; invite your partner for medium/high. Look for back doors and use Focus to find the safe code.",
    "Safe codes are randomised, and the map tells you what you're up against.", src=(N,))
tip("focus", "Focus", "Use Focus constantly", "Any time — combat, exploring, or looking for loot.",
    "Click both sticks (L3+R3).",
    "In a gunfight it slows time. Outside combat it highlights enemies (red), interactables (yellow), cash (green), safe-code notes, tracks and valuables; doors show white if usable, red if alarmed.",
    "Your Focus bar grows over time; Focus gains are permanent.")
tip("focus-home", "Focus", "Two free Focus boosts at Jason's house", "Early game, at home.",
    "Feed the snake (once a day) and shoot hoops at the net below the house.", "Quick, repeatable Focus gains.", src=(N,))
tip("stats", "Stats", "Train Health, Stamina and Focus", "Between missions.",
    "Weights → Health. Running, cycling, kayaking → Stamina. Fishing, pool, calm activities → Focus.",
    "Health and Stamina need upkeep; Focus gains stay.")
tip("buffs", "Stats", "Eat, sleep, shower for short boosts", "Before a big mission.",
    "Sleep, eat and shower. Look for the icons: pink heart (health), blue lightning (stamina), purple eye (Focus).",
    "Boosts last for the session or until you die.", src=(N,))
tip("gym", "Stats", "Gym technique", "Lifting weights.",
    "Press both triggers in quickly, release slowly, finish the set before stamina runs out. When the fitness-app ring closes, stop and have a protein bar or shake.",
    "Locks in the gains; the workout window reopens about once per in-game day. Training together at a gym trains both characters.", src=(N,))
tip("heat", "Police", "Lose the police by changing what they know", "You've got a wanted level.",
    "Change outfit or drop the disguise, holster your gun, switch or repaint your car, destroy CCTV footage in stores, and split up from your partner.",
    "Police track evidence about you, not just your position. Clear it without being seen and they lose you.",
    "Keep a spare outfit in the trunk.")
tip("stealing", "Cars", "Check a car's security before you steal it", "You like the look of a parked car.",
    "Hold Up on the D-pad, open WAiNK and point at the car to see its security, value and registration cost.",
    "Alarms alert people; trackers block mods; advanced trackers call the police if the car is moved too far (driving fast stops the ping).",
    "Keyless high-end cars need a Key Cloner, which unlocks in Chapter 3.")
tip("keep-car", "Cars", "Keep a stolen car", "You've stolen a car you want to keep.",
    "Drive it to a Pay 'n' Spray and pay the registration. Call it back any time with the Scooter Bros app (for a fee).",
    "Registered cars are yours; cheaper cars cost less to register.")
tip("rydeme", "Travel", "Fast travel with RydeMe", "You need to cross the map quickly.",
    "Set a waypoint, book a ride in RydeMe, and pay the extra $100 to skip the trip. Buses and trains work too, or switch characters.",
    "There's no pick-a-spot teleport.")
tip("switch", "Characters", "Switching opens after “Coffee Break”", "You want to play as Lucia.",
    "Keep going with the story; free switching opens in Chapter 2 after the mission Coffee Break.",
    "Chapter 1 is mostly Jason. Many missions still need a specific character.", src=(G,), spoiler=1)
tip("missables", "Missables", "Do these before Chapter 1 ends", "Late in Chapter 1.",
    "Do Lucia's balcony meditation at Jason's house and Shirley's two errands (rum, and stealing the scooter).",
    "Shirley's errands vanish once you start the mission Tourist Trap; neither can be done later.", src=(G,), spoiler=1)
tip("keys", "Missables", "Clear Key Lento before you leave", "You're still around the Keys.",
    "Take any Key Lento side activity that pops up (diving, fishing, Shirley's jobs) before the story moves you on.",
    "The drive back later is long. (GameSpot says do everything; Polygon says push the story — this is the middle ground.)", src=(N,))
tip("suppressor", "Combat", "Buy a suppressor early", "Your first visit to Ammu-Nation.",
    "Buy a suppressor (and a red-dot sight when you can).",
    "Police respond to gunfire reports and enemies react to every shot. With a sight, clicking the right stick snaps to first person.", src=(N,))
tip("non-lethal", "Combat", "Wound instead of kill", "You want to keep your criminal profile clean.",
    "Aim for limbs and joints (yellow hit marker = injured), knock people out, pop tyres to stop chases.",
    "Each character's profile follows how often you kill, and the most extreme level, Irredeemable, is permanent.")
tip("accessible", "Comfort", "Stuck on a fight or chase?", "A mission is too hard.",
    "Settings → Gameplay → Accessible Combat and/or Reduced Vehicle Damage.", "There's only one difficulty, so these are the easy-mode switches.", src=(G,))
tip("cheats-save", "Comfort", "Keep cheats away from your main save", "You want to try cheats.",
    "Make a separate save first.", "Cheats disable trophies.", src=(G,))
tip("phone", "World", "Read magazines and check phone reminders", "You're not sure what to do next.",
    "Flip fully through magazines and flyers. Check phone reminders (Up on D-pad).",
    "They can unlock contacts, fishing spots and whole side-mission chains.", src=(N,))
tip("update", "World", "Mission won't appear? Update first", "A marker, call or weather change never happens.",
    "Check your console's download queue for a title update before assuming you missed something.",
    "Updates on 23 Nov, 30 Nov and 8 Dec 2026 fixed progress blockers and autosave problems.", src=(N,))
tip("time", "World", "Skip time by sleeping", "An activity needs day or night.",
    "Sleep at Jason's house. The phone shows the time.", "Some activities depend on time of day.", src=(G,))

intro = dict(id="tip-intro", deck="tips", kind="info", title="About these tips", spoiler=0, checked=CHECKED, sources=[N, G], confidence="verified",
             front="Practical tips for your first hours and beyond.", back="Practical tips rewritten in our own words from two beginner guides (themselves built on GameSpot, Polygon, VGC, Push Square and others). “Verified” = both guides agree. “Reported” = only one says it. Story-adjacent tips are behind the spoiler setting.")
json.dump([intro] + T, open(sys.argv[1], "w"), indent=1, ensure_ascii=False)
print(len(T), "tips")
