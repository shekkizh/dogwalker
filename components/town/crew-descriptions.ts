import type { RequestId, WorkerId } from '@/lib/town/crew-requests';

export const workerDescriptions = {
  maya: 'Mochi knows the way back from every doorstep.',
  june: 'She can tie a windbreak before the first branch bends.',
  theo: 'He has walked every shortcut from the station to the quay.',
  bea: 'With two ovens going, she still remembers who takes the crust.',
} satisfies Record<WorkerId, string>;

export const requestDescriptions = {
  mochi:
    'Hazel is setting up her stall. Take Mochi around the green before she opens.',
  keys: 'The orchard gate is still locked. Get the spare keys from June to the morning crew.',
  mail: 'Alma bundled the inn’s letters with blue twine. The noon ferry takes the last bag.',
  seedlings:
    'The cabbage trays are crowded. June has fresh pots waiting by the glasshouse.',
  trellis:
    'Low branches are brushing the path. Lash them to the trellis before the cart comes.',
  market:
    'Hazel needs fruit sorted and wrapped before the afternoon shoppers arrive.',
  rolls: 'Bea promised the station crew a tray of warm rolls for their break.',
  jam: 'Alma saved a row of empty jars. Cook down the apples before supper.',
  apron: 'Otis has the soup on. Lay out bowls and chairs for the late shift.',
  shelter:
    'Wet passengers have arrived at the green. The hall needs benches and hot tea.',
  ropes:
    'The market awnings have pulled free. June is holding on to the last corner.',
  basket:
    'A picnic party left its lunch behind. Catch the last crossing with their basket.',
  chairs:
    'An extra choir has turned up at the green. Clear the tables before they sing.',
  footbridge:
    'The council needs the landing cleared and railings checked before the evening crossing.',
  allotments:
    'Families are waiting to plant. The council needs each plot pegged out before dusk.',
  canteen: 'Stock the hall and feed the road crew before they head home.',
  ferry:
    'Two neighborhoods share one boat tonight. The mayor’s office must set up the connecting service.',
  nursery:
    'The council nursery has offered saplings to protect the riverbank. Get them in before the crew leaves.',
  pantry:
    'The first families arrive tonight. Portion the grain sacks and open the town hall doors.',
  schoolboat:
    'The school ferry needs a pilot and a runner to connect the morning stops.',
  landing:
    'Lay boarding mats and flags before the afternoon boat brings passengers from the far bank.',
  sundown:
    'The regular launch is full. Run a relief service before the last tide turns.',
  breakfast:
    'Pack grain and fruit for families collecting their parcels after school.',
  soup: 'The public kitchen needs two sacks of wheat for the afternoon meal.',
  crates:
    'Sort two crates of apples before the kitchen crew begins its preserve run.',
  flowers:
    'Bundle June’s cut flowers for the station buyer. Their train leaves at noon.',
  parcel:
    'The morning surveyors need their instruments before they leave the quay.',
  lunch: 'Put fresh rolls on Alma’s counter before the change of shift.',
  harbor:
    'Meet two boats at the quay and carry their sealed mail to the station before the afternoon dispatch.',
  gauges:
    'Take readings along both banks for the river service before the next ferry sails.',
  breadline:
    'The school cooks expect fresh bread and apples from Riverbend for the afternoon meal.',
  orchardmeal:
    'Prepare a meal stop for the orchard crew before the evening carts leave.',
} satisfies Record<RequestId, string>;
