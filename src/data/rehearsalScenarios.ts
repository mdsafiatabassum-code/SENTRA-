import type { AppView } from '../types/sentra';

export interface RehearsalOption {
  id: string;
  label: string;
  readinessWeight: number; // Contributes to scenario participation & preparedness score (never survival prediction)
  benefits: string;
  limitations: string;
  outcomeSummary: string;
  nextStageTip: string;
}

export interface RehearsalStage {
  id: string;
  title: string;
  situation: string;
  options: RehearsalOption[];
}

export interface RehearsalScenario {
  id: string;
  title: string;
  topic: string;
  contextTag: string;
  durationLabel: string;
  summary: string;
  recommendedRouteView: AppView;
  importantConsiderations: string[];
  alternativeActions: string[];
  stages: RehearsalStage[];
}

export const SAFETY_REHEARSAL_SCENARIOS: RehearsalScenario[] = [
  {
    id: 'unexpected-cab-route',
    title: 'Scenario 1: Unexpected Cab Route',
    topic: 'Transit & Rideshare Verification',
    contextTag: 'Late-evening cab or rideshare',
    durationLabel: '3 stages',
    summary:
      'Your driver turns away from the expected main avenue toward an unfamiliar side corridor without mentioning a detour.',
    recommendedRouteView: 'journey',
    importantConsiderations: [
      'Detours can have ordinary causes like road closures, so verifying calm facts first avoids unnecessary panic.',
      'Sharing live journey details early reduces time lost if your discomfort increases.',
      'Choosing a well-lit public commercial stop rather than a secluded curb provides better visibility.',
    ],
    alternativeActions: [
      'Share your Journey Guardian code before confronting anyone verbally.',
      'Call a trusted contact aloud and casually state the street name you are passing.',
      'Ask to be dropped off at an open 24-hour pharmacy, hospital lobby, or transit plaza.',
    ],
    stages: [
      {
        id: 'cab-s1',
        title: 'Stage 1 · Initial Route Deviation',
        situation:
          'You are 10 minutes into an evening ride. Your map shows the vehicle turning off the main boulevard onto a darker residential street.',
        options: [
          {
            id: 'cab-s1-verify-share',
            label: 'Quietly check the route app & share journey status with Trusted Circle',
            readinessWeight: 35,
            benefits:
              'Maintains calm situational awareness while immediately updating your trusted contacts without escalating tension inside the car.',
            limitations:
              'Relies on active mobile signal and does not immediately change your physical route.',
            outcomeSummary:
              'You confirm there is no marked road closure on your map and quietly send your Journey Guardian update.',
            nextStageTip:
              'Next, consider how to verify the detour calmly or choose a safer stop.',
          },
          {
            id: 'cab-s1-ask-calmly',
            label: 'Ask the driver politely why the route changed',
            readinessWeight: 28,
            benefits:
              'Directly clarifies whether there is traffic, construction, or a GPS error, and signals that you are attentive.',
            limitations:
              'If the response feels evasive or defensive, you still need a backup plan ready.',
            outcomeSummary:
              'The driver gives a vague reply and continues another two blocks without returning to the main road.',
            nextStageTip:
              'Trust your observation and decide your next step for visibility and exit.',
          },
          {
            id: 'cab-s1-ignore',
            label: 'Continue riding without checking or notifying anyone yet',
            readinessWeight: 16,
            benefits:
              'Avoids awkward conversation if it turns out to be a minor navigation shortcut.',
            limitations:
              'Leaves your trusted contacts without updated context and delays creating exit options if discomfort grows.',
            outcomeSummary:
              'After two more turns, the street grows quieter and you realize you have not notified anyone of your current corridor.',
            nextStageTip:
              'Even late in a trip, quietly sharing context or preparing an exit option helps.',
          },
        ],
      },
      {
        id: 'cab-s2',
        title: 'Stage 2 · Choosing Your Next Move',
        situation:
          'You still do not recognize the side streets, and the car is slowing near an unlit intersection ahead.',
        options: [
          {
            id: 'cab-s2-discreet-sos',
            label: 'Trigger a discreet Rescue Relay alert & open Safe Exit venues',
            readinessWeight: 35,
            benefits:
              'Quietly alerts your circle with your latest location and locates open nearby public destinations like hospitals or 24-hour pharmacies.',
            limitations:
              'Trusted contacts need a moment to acknowledge; pair this with moving toward a populated stop.',
            outcomeSummary:
              'Your Rescue Relay incident opens silently, and Safe Exit highlights a lit hospital reception 300 meters ahead.',
            nextStageTip:
              'Decide how and where to exit safely.',
          },
          {
            id: 'cab-s2-call-friend',
            label: 'Place a phone call to a contact mentioning nearby landmarks aloud',
            readinessWeight: 30,
            benefits:
              'Creates an immediate live voice witness and signals clearly that someone expects you momentarily.',
            limitations:
              'A call may not be answered right away late at night; Rescue Relay offers multi-contact backup.',
            outcomeSummary:
              'Your sister answers and stays on the line while noting the cross-street you read aloud.',
            nextStageTip:
              'Look for a lit, staffed location before asking the driver to stop.',
          },
          {
            id: 'cab-s2-exit-dark',
            label: 'Ask to stop immediately right at the dark intersection',
            readinessWeight: 18,
            benefits:
              'Ends the ride quickly if you feel unsafe remaining inside.',
            limitations:
              'Exiting onto a deserted, unlit block can leave you exposed without shelter nearby.',
            outcomeSummary:
              'You consider stepping out, then spot brighter storefronts one block further on the main road.',
            nextStageTip:
              'When possible, aim to step out near open, staffed lighting.',
          },
        ],
      },
      {
        id: 'cab-s3',
        title: 'Stage 3 · Reaching Visibility & Documenting',
        situation:
          'You exit safely near an open, brightly lit pharmacy lobby and your trusted contact is checking in.',
        options: [
          {
            id: 'cab-s3-document',
            label: 'Stay inside the lit venue, confirm Rescue Relay update, and note trip details in Aftercare',
            readinessWeight: 30,
            benefits:
              'Keeps you in a staffed public space while preserving accurate vehicle and route details while fresh.',
            limitations:
              'Takes a few calm minutes; prioritize physical comfort and safe onward transport first.',
            outcomeSummary:
              'You update your trusted contact, arrange an alternate ride from inside the store, and save a factual Aftercare note.',
            nextStageTip: 'Rehearsal complete.',
          },
          {
            id: 'cab-s3-walk-home-fast',
            label: 'Walk home quickly along the side street right away',
            readinessWeight: 20,
            benefits:
              'Gets you moving toward home without waiting.',
            limitations:
              'Leaving a lit venue before confirming a trusted contact or safe onward transit may increase exposure.',
            outcomeSummary:
              'You pause to confirm your contact is tracking your walk before leaving the lit entrance.',
            nextStageTip: 'Rehearsal complete.',
          },
        ],
      },
    ],
  },
  {
    id: 'someone-following-you',
    title: 'Scenario 2: Someone Following You',
    topic: 'Situational Awareness on Foot',
    contextTag: 'Walking home at dusk or night',
    durationLabel: '3 stages',
    summary:
      'While walking from a transit stop, you notice the same individual matching your pace across two consecutive turns.',
    recommendedRouteView: 'safe-exit',
    importantConsiderations: [
      'Changing direction or crossing streets calmly helps confirm whether someone is actually trailing you without confrontation.',
      'Avoid leading anyone directly to a private apartment entrance or unlit doorway.',
      'Staffed open venues (pharmacies, hospitals, cafes, transit desks) offer immediate social presence.',
    ],
    alternativeActions: [
      'Use SENTRA AI Safety Companion in discreet mode for step-by-step guidance.',
      'Look up nearest open safe exits before altering course.',
      'Request a trusted contact to meet you or remain on voice call.',
    ],
    stages: [
      {
        id: 'follow-s1',
        title: 'Stage 1 · Testing & Creating Visibility',
        situation:
          'After two turns, footsteps behind you speed up slightly whenever you quicken your pace. Your apartment gate is three quiet blocks ahead.',
        options: [
          {
            id: 'follow-s1-cross',
            label: 'Cross to the brighter, busier side of the street toward open shops',
            readinessWeight: 35,
            benefits:
              'Creates distance, increases lighting and witnesses, and tests whether the person mirrors your crossing.',
            limitations:
              'Requires paying close attention to traffic while crossing.',
            outcomeSummary:
              'You cross safely toward a lit commercial strip; the person hesitates, then crosses as well.',
            nextStageTip: 'Avoid heading to your private doorway while uncertain.',
          },
          {
            id: 'follow-s1-head-home',
            label: 'Walk faster straight toward your quiet apartment doorway',
            readinessWeight: 15,
            benefits:
              'Feels natural because home feels familiar and close.',
            limitations:
              'Fumbling for keys at an unlit private entrance can reveal where you live and reduce bystander presence.',
            outcomeSummary:
              'Mid-block, you realize your building foyer has no security guard on duty and reconsider.',
            nextStageTip: 'Redirecting toward a staffed public location protects privacy and increases support.',
          },
          {
            id: 'follow-s1-turn-confront',
            label: 'Stop suddenly and confront the person directly on the empty sidewalk',
            readinessWeight: 18,
            benefits:
              'Signals awareness if the person was merely distracted.',
            limitations:
              'Can escalate unpredictably in an isolated area without nearby bystanders.',
            outcomeSummary:
              'You decide keeping distance and moving toward lit storefronts is safer than stopping alone.',
            nextStageTip: 'Seek staffed spaces before engaging.',
          },
        ],
      },
      {
        id: 'follow-s2',
        title: 'Stage 2 · Seeking Support & Assistance',
        situation:
          'You reach a corner with a staffed 24-hour pharmacy and a bright bus shelter 40 meters further.',
        options: [
          {
            id: 'follow-s2-enter-venue',
            label: 'Step inside the open pharmacy, alert staff calmly, and activate Rescue Relay',
            readinessWeight: 35,
            benefits:
              'Places you inside a monitored, well-lit interior with staff while coordinating a trusted contact via Rescue Relay.',
            limitations:
              'Store staff are not trained security, so still contact trusted circle or authorities if needed.',
            outcomeSummary:
              'Inside near the counter, you trigger Rescue Relay and notify a trusted contact who marks Responding.',
            nextStageTip: 'Decide on safe onward movement once inside.',
          },
          {
            id: 'follow-s2-ai-check',
            label: 'Message SENTRA AI discreetly while standing near the bright bus stop',
            readinessWeight: 26,
            benefits:
              'Helps organize clear options quietly and offers one-tap Safe Exit / SOS controls.',
            limitations:
              'Standing outdoors at a curb offers less shelter than stepping inside an open venue.',
            outcomeSummary:
              'SENTRA AI recommends stepping inside the adjacent pharmacy lobby and sharing your exact spot.',
            nextStageTip: 'Moving indoors gives you time and safety to plan.',
          },
        ],
      },
      {
        id: 'follow-s3',
        title: 'Stage 3 · Safe Departure & Follow-Up',
        situation:
          'The person walks past the storefront. Your trusted contact asks if you want them to meet you or order a door-to-door cab.',
        options: [
          {
            id: 'follow-s3-wait-escort',
            label: 'Wait inside until your responding contact arrives or your tracked cab pulls right to the entrance',
            readinessWeight: 30,
            benefits:
              'Ensures you do not step back onto the sidewalk alone while the person could still be nearby.',
            limitations:
              'Adds 10–15 minutes of waiting inside.',
            outcomeSummary:
              'Your contact arrives at the entrance, you resolve the Rescue Relay cleanly, and log an Aftercare note if needed.',
            nextStageTip: 'Rehearsal complete.',
          },
          {
            id: 'follow-s3-leave-immediately',
            label: 'Leave alone right away since they walked past',
            readinessWeight: 18,
            benefits:
              'Saves waiting time if the coast looks clear.',
            limitations:
              'Someone could wait just out of sight down the block.',
            outcomeSummary:
              'Waiting a few extra minutes with live check-in coverage offers stronger peace of mind.',
            nextStageTip: 'Rehearsal complete.',
          },
        ],
      },
    ],
  },
  {
    id: 'stranded-at-night',
    title: 'Scenario 3: Stranded at Night',
    topic: 'Late-Night Stranded Planning',
    contextTag: 'Missed last train / cancelled ride after hours',
    durationLabel: '3 stages',
    summary:
      'Your last connecting bus stops running early due to a schedule change, leaving you in an unfamiliar commercial district after 11:30 PM.',
    recommendedRouteView: 'safe-exit',
    importantConsiderations: [
      'Moving into an active staffed area (hospital lobby, police desk, hotel lobby, 24h transit desk) buys safe waiting time.',
      'Checking phone battery and keeping one trusted contact briefed prevents sudden communication gaps.',
      'Accepting unverified private rides from strangers carries significant uncertainty.',
    ],
    alternativeActions: [
      'Open Safe Exit Intelligence to verify open emergency rooms, police stations, or staffed transit stations.',
      'Start a Journey Guardian session with short 5–10 minute check-ins.',
    ],
    stages: [
      {
        id: 'strand-s1',
        title: 'Stage 1 · Immediate Shelter & Orientation',
        situation:
          'The bus bay lights dim and only a few people remain outside. Your phone has 42% battery and local rideshares show an 18-minute wait.',
        options: [
          {
            id: 'strand-s1-safe-exit',
            label: 'Use Safe Exit Intelligence to walk to the nearest open 24h transit hub or hospital lobby',
            readinessWeight: 35,
            benefits:
              'Relocates you quickly from an empty curb into a staffed, camera-monitored public waiting zone.',
            limitations:
              'Requires a short walk; keep maps brief and stay on main illuminated avenues.',
            outcomeSummary:
              'Safe Exit shows a staffed regional rail concourse 4 minutes away on the main avenue.',
            nextStageTip: 'Keep your trusted circle informed before arranging your ride.',
          },
          {
            id: 'strand-s1-wait-curb',
            label: 'Wait alone right at the closed bus bay for 18 minutes',
            readinessWeight: 18,
            benefits:
              'No extra walking required.',
            limitations:
              'Standing stationary in a closing transit bay reduces visibility and support.',
            outcomeSummary:
              'Waiting outside feels increasingly exposed as the surrounding shops pull down shutters.',
            nextStageTip: 'Relocating to an open public interior is usually steadier.',
          },
        ],
      },
      {
        id: 'strand-s2',
        title: 'Stage 2 · Ride Verification & Check-In',
        situation:
          'An unmarked car slows near the curb and the driver offers an inexpensive cash ride toward your neighborhood.',
        options: [
          {
            id: 'strand-s2-decline',
            label: 'Politely decline, stay inside the staffed concourse, and book a verified tracked ride with Journey Guardian',
            readinessWeight: 35,
            benefits:
              'Preserves driver traceability, trip receipt records, and shared Journey Guardian status with your circle.',
            limitations:
              'Costs more or takes slightly longer than accepting an ad-hoc ride.',
            outcomeSummary:
              'You decline calmly, start Journey Guardian with a share code, and wait inside until the verified plate arrives.',
            nextStageTip: 'Verify the vehicle license plate before getting in.',
          },
          {
            id: 'strand-s2-accept',
            label: 'Accept the unmarked cash ride to get home faster',
            readinessWeight: 10,
            benefits:
              'Shorter immediate wait.',
            limitations:
              'Provides zero trip tracking, driver verification, or route accountability.',
            outcomeSummary:
              'Even when tired, waiting inside a staffed hall for a verifiable ride preserves key safety layers.',
            nextStageTip: 'Always prioritize verifiable transport or trusted pickup.',
          },
        ],
      },
      {
        id: 'strand-s3',
        title: 'Stage 3 · Completing the Trip Safely',
        situation:
          'Your verified cab arrives. You confirm the license plate and driver name before entering.',
        options: [
          {
            id: 'strand-s3-checkin',
            label: 'Send a Journey Guardian check-in with the vehicle note & confirm arrival at home',
            readinessWeight: 30,
            benefits:
              'Keeps trusted contacts updated from pickup to doorstep.',
            limitations:
              'Requires remembering to tap Confirm Safe Arrival upon reaching your door.',
            outcomeSummary:
              'You check in smoothly and close your Journey Guardian session once safely inside.',
            nextStageTip: 'Rehearsal complete.',
          },
          {
            id: 'strand-s3-silent-end',
            label: 'Put the phone away without notifying your contact once inside the cab',
            readinessWeight: 20,
            benefits:
              'Conserves a bit of battery.',
            limitations:
              'May trigger an unnecessary missed check-in alert if contacts were waiting for your update.',
            outcomeSummary:
              'Sending a quick 5-second message keeps everyone aligned and prevents confusion.',
            nextStageTip: 'Rehearsal complete.',
          },
        ],
      },
    ],
  },
  {
    id: 'phone-battery-critical',
    title: 'Scenario 4: Phone Battery Critical',
    topic: 'Low-Power Continuity & Redundancy',
    contextTag: 'Under 8% battery during late commute',
    durationLabel: '3 stages',
    summary:
      'Your phone drops to 7% battery with 25 minutes left in your commute through an area you do not know well.',
    recommendedRouteView: 'rescue-relay',
    importantConsiderations: [
      'Sending one concise location + destination + ETA message BEFORE the battery dies is far more valuable than draining the last 5% browsing.',
      'Enabling low-power mode, dimming screen brightness, and closing background video/apps extends critical standby.',
      'Having one or two physical habits (memorized trusted phone number, backup cash/transit card) protects you if the phone powers off.',
    ],
    alternativeActions: [
      'Share your Journey Guardian ETA & destination immediately while you still have signal.',
      'Locate an open public venue with outlets or staffed assistance before battery hits 1%.',
    ],
    stages: [
      {
        id: 'bat-s1',
        title: 'Stage 1 · Immediate Data Preservation (7% Battery)',
        situation:
          'Your screen flashes a 7% warning while you are switching trains. Streaming audio and full brightness are active.',
        options: [
          {
            id: 'bat-s1-snapshot',
            label: 'Send your current station, destination, ETA & low-battery notice to Trusted Circle, then enable Low Power Mode',
            readinessWeight: 35,
            benefits:
              'Gives your circle exact context and an expected arrival window BEFORE the phone shuts down, preventing false alarm or blind spots.',
            limitations:
              'Does not recharge the device; you still need to protect the remaining charge.',
            outcomeSummary:
              'Your contacts know which train line you boarded, your battery status, and when to expect your arrival ping.',
            nextStageTip: 'Now conserve power and check onward transit visibility.',
          },
          {
            id: 'bat-s1-scroll',
            label: 'Keep maps open at full brightness watching your blue dot continuously',
            readinessWeight: 14,
            benefits:
              'Feels reassuring in the moment.',
            limitations:
              'High screen brightness plus continuous GPS drains the final 7% within minutes before anyone knows your plan.',
            outcomeSummary:
              'Your battery drops to 3% quickly; sending a concise summary text immediately preserves critical context.',
            nextStageTip: 'Capture location and ETA first, then dim and conserve.',
          },
        ],
      },
      {
        id: 'bat-s2',
        title: 'Stage 2 · Power & Shelter Decision (3% Battery)',
        situation:
          'You exit the train at a suburban station at 10:45 PM. Battery is now 3%.',
        options: [
          {
            id: 'bat-s2-station-desk',
            label: 'Ask the staffed station booth / nearby open cafe for a brief outlet charge or landline call before walking out',
            readinessWeight: 35,
            benefits:
              'Uses staffed public resources to restore enough charge for safe onward navigation and arrival confirmation.',
            limitations:
              'Adds a short stop if you are eager to get home.',
            outcomeSummary:
              'A quick 8-minute charge near the station desk brings your phone back to 16% and lets your circle stay connected.',
            nextStageTip: 'Keep memorized contact numbers written on a backup card in your wallet.',
          },
          {
            id: 'bat-s2-walk-blind',
            label: 'Walk out into the quiet neighborhood hoping the 3% lasts until your front door',
            readinessWeight: 18,
            benefits:
              'Starts walking immediately.',
            limitations:
              'If the phone powers off mid-walk, you lose directions, SOS access, and ability to tell contacts you arrived.',
            outcomeSummary:
              'Getting even 10–15% charge at a staffed public counter provides a reliable safety margin.',
            nextStageTip: 'Build low-battery habits into every evening bag check.',
          },
        ],
      },
      {
        id: 'bat-s3',
        title: 'Stage 3 · Post-Trip Readiness',
        situation:
          'You reach home safely after charging briefly.',
        options: [
          {
            id: 'bat-s3-check',
            label: 'Notify Trusted Circle of safe arrival & prepare an offline backup card + power bank habit',
            readinessWeight: 30,
            benefits:
              'Closes the loop clearly for contacts and removes single-device dependency next time.',
            limitations:
              'Requires carrying a small compact power bank or written emergency numbers.',
            outcomeSummary:
              'Your contacts receive confirmation and you strengthen your low-power commute plan.',
            nextStageTip: 'Rehearsal complete.',
          },
        ],
      },
    ],
  },
  {
    id: 'uncomfortable-public-situation',
    title: 'Scenario 5: Uncomfortable Public Situation',
    topic: 'Boundary Setting & Public Ally Support',
    contextTag: 'Unwanted persistent attention in a crowded venue',
    durationLabel: '3 stages',
    summary:
      'While waiting in a crowded cafe or transit hall, a stranger sits uncomfortably close, ignores polite body language, and asks personal questions about where you live.',
    recommendedRouteView: 'companion',
    importantConsiderations: [
      'You never owe personal details (real destination, address, whether you live alone) to anyone.',
      'Moving closer to staff, families, or security counters changes social dynamics cleanly without a scene.',
      'Documenting unsettling repeat incidents in SENTRA Aftercare can help if patterns recur on your regular commute.',
    ],
    alternativeActions: [
      'Move directly toward the cashier, station attendant, or security desk.',
      'Use Discreet Mode on SENTRA AI to plan a calm exit.',
    ],
    stages: [
      {
        id: 'pub-s1',
        title: 'Stage 1 · Setting Boundaries & Protecting Privacy',
        situation:
          'The person leans closer and asks which stop you get off at and whether you live nearby.',
        options: [
          {
            id: 'pub-s1-move-staff',
            label: 'Give a neutral non-answer ("Meeting someone shortly"), stand up, and move beside the staffed counter',
            readinessWeight: 35,
            benefits:
              'Protects private location details, avoids escalating conflict, and puts staff/witnesses right next to you.',
            limitations:
              'If the person follows you to the counter, notify staff directly right away.',
            outcomeSummary:
              'You calmly stand near the barista counter where staff have direct sightlines.',
            nextStageTip: 'Do not feel pressured to be overly polite at the expense of comfort.',
          },
          {
            id: 'pub-s1-share-real',
            label: 'Answer truthfully out of politeness so you do not seem rude',
            readinessWeight: 12,
            benefits:
              'Temporarily avoids awkwardness.',
            limitations:
              'Reveals real commute or neighborhood details to someone already crossing boundaries.',
            outcomeSummary:
              'Protecting personal routine info with brief neutral answers keeps your privacy intact.',
            nextStageTip: 'You always have the right to withhold personal routine information.',
          },
        ],
      },
      {
        id: 'pub-s2',
        title: 'Stage 2 · Involving Bystanders or Staff Discreetly',
        situation:
          'The person lingers near your new spot and glances over repeatedly.',
        options: [
          {
            id: 'pub-s2-alert-staff',
            label: 'Tell the venue staff quietly ("I am uncomfortable with that person—could I wait near the counter a few minutes?") & alert a contact',
            readinessWeight: 35,
            benefits:
              'Enlists trained venue staff as allies and ensures you do not exit alone until safe.',
            limitations:
              'Staff attention may vary in very busy spaces; be clear and direct.',
            outcomeSummary:
              'The staff member immediately acknowledges, keeps watch, and offers to call venue security or wait while your cab arrives.',
            nextStageTip: 'Observe whether the person exits before you leave.',
          },
          {
            id: 'pub-s2-slip-out-alone',
            label: 'Slip out the back or side door quickly without telling anyone',
            readinessWeight: 18,
            benefits:
              'Leaves the immediate table fast.',
            limitations:
              'Could place you outside alone in a quieter alley or curb where help is farther away.',
            outcomeSummary:
              'Remaining in sight of staff until your tracked ride or contact arrives reduces exposure.',
            nextStageTip: 'Use staffed presence to your advantage.',
          },
        ],
      },
      {
        id: 'pub-s3',
        title: 'Stage 3 · Recovery & Optional Documentation',
        situation:
          'Venue security escorts you to your verified ride and you arrive safely.',
        options: [
          {
            id: 'pub-s3-aftercare',
            label: 'Save an optional Aftercare note if this occurred on your regular commute route',
            readinessWeight: 30,
            benefits:
              'Tracks date, time, and venue details privately in case a pattern emerges on the same route.',
            limitations:
              'Completely optional—only document what feels helpful, with zero pressure to report.',
            outcomeSummary:
              'You save a factual draft in SENTRA Aftercare and take a quiet moment to decompress.',
            nextStageTip: 'Rehearsal complete.',
          },
        ],
      },
    ],
  },
  {
    id: 'unable-to-speak',
    title: 'Scenario 6: Unable to Speak',
    topic: 'Discreet Non-Verbal Emergency Response',
    contextTag: 'Cannot make a voice call safely',
    durationLabel: '3 stages',
    summary:
      'You are in an enclosed space or nearby someone whose behavior makes you feel unsafe, and speaking aloud on a call could escalate the situation.',
    recommendedRouteView: 'rescue-relay',
    importantConsiderations: [
      'Discreet screen controls and one-tap Rescue Relay allow communication without making sound.',
      'Pre-configuring Trusted Circle contacts BEFORE an emergency avoids typing long explanations under pressure.',
      'Silent alerts should still distinguish clearly between a live check-in and needing urgent help.',
    ],
    alternativeActions: [
      'Use SENTRA Discreet Mode and low-visibility SOS trigger.',
      'Use quick-action chips in SENTRA AI Companion instead of typing sentences.',
    ],
    stages: [
      {
        id: 'mute-s1',
        title: 'Stage 1 · Silent Signal Selection',
        situation:
          'You cannot speak aloud without drawing attention. Your screen brightness is high and standard red alerts might be noticed over your shoulder.',
        options: [
          {
            id: 'mute-s1-discreet',
            label: 'Enable Discreet Mode, lower screen brightness, and activate Discreet Silent Escalation',
            readinessWeight: 35,
            benefits:
              'Lowers visual signature on screen while queuing Rescue Relay with your latest location and active journey context.',
            limitations:
              'Contacts rely on receiving the app/relay update rather than hearing voice urgency; concise notes help.',
            outcomeSummary:
              'Rescue Relay activates in discreet mode and shares your last captured location without audio alarms.',
            nextStageTip: 'Provide brief one-tap context if safe to do so.',
          },
          {
            id: 'mute-s1-voice',
            label: 'Dial a voice call on speakerphone anyway',
            readinessWeight: 12,
            benefits:
              'Immediate audio connection if you actually want deterrence.',
            limitations:
              'If speaking could provoke hostility in close quarters, silent signaling avoids sudden confrontation.',
            outcomeSummary:
              'Silent text/relay escalation preserves discretion while still bringing help into the loop.',
            nextStageTip: 'Discreet communication tools exist precisely for non-verbal moments.',
          },
        ],
      },
      {
        id: 'mute-s2',
        title: 'Stage 2 · Coordinating Without Voice',
        situation:
          'A trusted contact acknowledges your Rescue Relay alert and asks in the Relay feed whether they should call you or come meet you.',
        options: [
          {
            id: 'mute-s2-relay-note',
            label: 'Send a 3-word silent Relay note ("Cannot talk, meet") & verify who clicked Responding',
            readinessWeight: 35,
            benefits:
              'Prevents your contact from accidentally ringing your phone loudly and confirms one primary person is coming.',
            limitations:
              'Requires brief glance at screen; keep phone angled privately.',
            outcomeSummary:
              'Your primary responder confirms "Responding" and stops calling so your phone stays silent.',
            nextStageTip: 'Look for a natural public exit opportunity if movement becomes safe.',
          },
          {
            id: 'mute-s2-ignore-reply',
            label: 'Do not reply to the contact question',
            readinessWeight: 18,
            benefits:
              'Minimizes phone interaction completely.',
            limitations:
              'A worried contact might repeatedly ring your phone, creating unwanted sound.',
            outcomeSummary:
              'Short non-verbal Relay status tags stop unwanted incoming ringtones.',
            nextStageTip: 'Concise presets prevent accidental audible rings.',
          },
        ],
      },
      {
        id: 'mute-s3',
        title: 'Stage 3 · Safe Exit & Closure',
        situation:
          'Your responding contact meets you at the next public lobby / door and you step out safely.',
        options: [
          {
            id: 'mute-s3-resolve',
            label: 'Confirm safety and resolve Rescue Relay with confirmation so the incident timeline is preserved',
            readinessWeight: 30,
            benefits:
              'Signals clearly to all contacts that you are safe while preserving chronological history.',
            limitations:
              'Confirmation prompt ensures you never close an alert accidentally.',
            outcomeSummary:
              'Rescue Relay marks the incident Resolved cleanly across your circle.',
            nextStageTip: 'Rehearsal complete.',
          },
        ],
      },
    ],
  },
];

export interface RehearsalCoachFeedback {
  coachingFeedback: string;
  benefits: string;
  limitations: string;
  keyTakeaway: string;
  source: 'gemini_live' | 'demo_coach';
}

export function generateDemoRehearsalCoach(
  option: RehearsalOption
): RehearsalCoachFeedback {
  return {
    coachingFeedback: `${option.outcomeSummary} Notice how preparing calm steps ahead of time helps reduce hesitation under stress—while remembering every real situation differs.`,
    benefits: option.benefits,
    limitations: option.limitations,
    keyTakeaway: option.nextStageTip,
    source: 'demo_coach',
  };
}
