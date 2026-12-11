import { escapeHtml } from "./events-content.ts";

/**
 * Food and drinks for Darren's Speakeasy.
 *
 * Edit this file, then put renderCookSection() back into reference/Ref/index.html.
 * npm run lint fails if the page drifts from this source.
 *
 * Items, prices, sizes, times, and options are the published pages, in that order:
 * - Drinks: https://darrensspeakeasyrenton.com/drink-menu/
 * - Appetizers: https://darrensspeakeasyrenton.com/appetizer-menu/
 * - Entrées: https://darrensspeakeasyrenton.com/food-menu/
 * - Dessert: https://darrensspeakeasyrenton.com/dessert/
 *
 * Descriptions are the venue's sentences or a short reading of the ingredients
 * they listed. Prices, allergens, and availability are not filled in when the
 * source left them out. venueReview records those gaps.
 *
 * The background footage is separate from this menu. See the README for
 * instructions on replacing the video and its still image.
 */

export const COOK_PAGE_ID = "let-him-cook";
export const COOK_PAGE_LABEL = "Let Him Cook!";
export const COOK_ORDER_NOTE = "Place orders at the bar";
export const COOK_VIDEO_SRC = "assets/venue/cook-loop.mp4";
export const COOK_POSTER_SRC = "assets/venue/cook-poster.jpg";

export const MENU_SOURCES = {
  drinks: "https://darrensspeakeasyrenton.com/drink-menu/",
  appetizers: "https://darrensspeakeasyrenton.com/appetizer-menu/",
  entrees: "https://darrensspeakeasyrenton.com/food-menu/",
  dessert: "https://darrensspeakeasyrenton.com/dessert/",
} as const;

export type MenuPrice = {
  amount: string;
  label?: string;
};

export type MenuChoice = {
  name: string;
  detail?: string;
  price?: string;
};

export type MenuChoiceGroup = {
  label: string;
  items: readonly MenuChoice[];
};

export type MenuItem = {
  name: string;
  prices: readonly MenuPrice[];
  minutes?: number;
  description?: string;
  choices?: readonly MenuChoiceGroup[];
};

export type MenuBlock = {
  title?: string;
  items: readonly MenuItem[];
};

export type MenuSection = {
  title?: string;
  blocks: readonly MenuBlock[];
};

export type MenuCategory = {
  id: "drinks" | "appetizers" | "entrees" | "dessert";
  title: string;
  sections: readonly MenuSection[];
};

function drink(name: string, amount: string, description?: string): MenuItem {
  return description ? { name, prices: [{ amount }], description } : { name, prices: [{ amount }] };
}

function plate(
  name: string,
  amount: string,
  minutes: number,
  extra?: Pick<MenuItem, "description" | "choices">,
): MenuItem {
  return { name, prices: [{ amount }], minutes, ...extra };
}

const martini = (name: string, description?: string): MenuItem => drink(name, "$14", description);

export const menu: readonly MenuCategory[] = [
  {
    id: "drinks",
    title: "Drinks",
    sections: [
      {
        title: "Specialty Drinks",
        blocks: [
          {
            title: "Martinis",
            items: [
              martini("Lychee", "Pear vodka, elderflower liqueur, lychee, and lemon juice."),
              martini(
                "Caramel Apple",
                "Velvety vodka with crisp sour apple and rich butterscotch, drizzled with a decadent caramel-rimmed glass.",
              ),
              martini(
                "Dirty Monkey",
                "Whisky layered with ripe banana and rich peanut butter liqueur for a smooth, indulgent finish.",
              ),
              martini(
                "Midori Sour",
                "Smooth vodka and vibrant melon liqueur balanced with a bright sweet-and-sour finish.",
              ),
              martini(
                "Fiji",
                "Exquisite rum and coconut rum layered with pineapple and lime, evoking the pristine beauty of island shores.",
              ),
              martini("Espresso"),
              martini("Grand Lemon Drop"),
            ],
          },
          {
            items: [
              drink("Beautiful", "$16", "Grand Marnier and Hennessy."),
              drink(
                "Old Fashioned Bourbon",
                "$16",
                "Demerara sugar gently muddled with aromatic and orange bitters, finished over a crystal-clear ice sphere.",
              ),
              {
                name: "Sangria",
                prices: [
                  { amount: "$8", label: "glass" },
                  { amount: "$40", label: "pitcher, 8 servings" },
                ],
                description: "Your choice of red or white with a fruit medley.",
              },
              {
                name: "Mimosa’s",
                prices: [
                  { amount: "$8", label: "glass" },
                  { amount: "$30", label: "carafe" },
                ],
                description:
                  "Features a bottle of champagne and an individual juice carafe with your choice of orange, pineapple, or cranberry juice.",
                choices: [
                  {
                    label: "Juice",
                    items: [{ name: "Orange" }, { name: "Pineapple" }, { name: "Cranberry" }],
                  },
                ],
              },
              drink(
                "Peach Bellini",
                "$9",
                "A Canadian staple. #IYKYK Organic peach mix with champagne, topped with sangria.",
              ),
              drink("Frosé", "$9", "Frozen rosé wine slushy made with organic strawberry and lemon flavor."),
              drink("Moscow Mule", "$12"),
              drink("Vodka Red Bull", "$12"),
              drink("Cadillac Magarita", "$15"),
            ],
          },
        ],
      },
      {
        title: "Spirits",
        blocks: [
          {
            title: "Whisky",
            items: [
              drink("Crown Royal", "$8"),
              drink("Jameson", "$9"),
              drink("Heaven Hill 7 Year 100 Proof", "$14"),
              drink("Proper Twelve", "$10"),
              drink("Jack Daniels", "$9"),
              drink("Bharti Rye", "$15"),
              drink("Basil Hayden Rye", "$13"),
              drink("Basil Hayden Small Batch", "$14"),
              drink("Basil Hayden Toast", "$15"),
            ],
          },
          {
            title: "Vodka",
            items: [
              drink("Tito’s", "$8"),
              drink("Kettle One", "$10"),
              drink("Grey Goose", "$10"),
              drink("Deep Eddy Lemon Vodka", "$8"),
            ],
          },
          {
            title: "Tequila",
            items: [
              drink("1800 Blanco", "$8"),
              drink("Patron Silver", "$12"),
              drink("Don Julio Resposado", "$13"),
              drink("Clase Azul", "$35"),
            ],
          },
          {
            title: "Rum",
            items: [
              drink("Bacardi White", "$8"),
              drink("Malibu Coconut", "$8"),
              drink("Kahlua Coffee Liqueur", "$8"),
              drink("Fiji Overproof", "$10"),
              drink("Fiji Bounty", "$10"),
            ],
          },
          {
            title: "Gin",
            items: [drink("Empress Indigo", "$12"), drink("Empress Gin Original", "$12")],
          },
          {
            title: "Cognac",
            items: [
              drink("Hennessy VSOP", "$14"),
              drink("Hennessy XO", "$35"),
              drink("Hennessy VS", "$12"),
              drink("Monica Lewinsky", "$45"),
            ],
          },
          {
            title: "Shooters",
            items: [
              drink("2Pac Shot", "$8", "Red Passion Alize."),
              drink("BJ Shot", "$8", "Irish cream, Ameretto, topped with whip cream."),
              drink("King Kong Shot", "$8", "Crown and banana liqueur."),
              drink("Jager Bomb", "$9"),
              drink("Scoobie", "$12"),
            ],
          },
        ],
      },
      {
        title: "Wine & Champagne",
        blocks: [
          {
            items: [
              drink("Silver Gate Sauv Blanc", "$12 | $35"),
              drink("Unshackled Sauv Blanc", "$5 | $50"),
              drink("Silver Gate Cab Sauv", "$12 | $35"),
              drink("Freixenet", "$8 | $25", "Spain – Cava Brut."),
            ],
          },
        ],
      },
      {
        title: "Beer, Seltzer & Cider",
        blocks: [
          {
            items: [
              drink("Molson Canadian", "$7"),
              drink("Kokanee", "$7"),
              drink("Corona, Coors Light", "$7"),
              drink("Elysian Space Dust IPA, Bodhizafa IPA", "$8"),
              {
                ...drink("Suntory Minus-196", "$10"),
                choices: [
                  {
                    label: "Flavors",
                    items: [{ name: "Strawberry" }, { name: "Lemon" }, { name: "Peach" }],
                  },
                ],
              },
              drink("White Claw Surge", "$8", "Variety of flavors."),
              drink("Angry Orchard Cider", "$8"),
            ],
          },
        ],
      },
      {
        title: "Mocktails & N/A",
        blocks: [
          {
            items: [
              drink("Tropical Mocktail", "$8"),
              drink("Corona N/A", "$5"),
              drink("Ritual Whisky N/A", "$8"),
              drink("Ginger Beer", "$5"),
              drink("Canadian Crush Cream Soda", "$5"),
              drink("Red Bull", "$6"),
              drink("Shirley Temple", "$5"),
              drink("Fruity Shirley", "$6"),
              drink("Fiji Water", "$4"),
            ],
          },
        ],
      },
    ],
  },
  {
    id: "appetizers",
    title: "Appetizers",
    sections: [
      {
        blocks: [
          {
            items: [
              plate("Samosas", "$12", 25, {
                description: "Served with tamarind chutney.",
                choices: [
                  {
                    label: "Choice",
                    items: [
                      {
                        name: "Vegetable",
                        detail: "Potato, onion, peas, and cilantro. 100% vegetarian and vegan.",
                      },
                      { name: "Butter Chicken", detail: "Tender chicken marinated in Indian spices." },
                    ],
                  },
                ],
              }),
              plate("Loaded Tators", "$12", 35, {
                description: "Tator tots with three cheese blend, bacon bits, chives, and sour cream.",
                choices: [
                  {
                    label: "Add-ons",
                    items: [
                      { name: "Nacho Cheese", price: "$1.50" },
                      { name: "Jalapeno", price: "$1.50" },
                      { name: "Extra cheese", price: "$1.50" },
                    ],
                  },
                ],
              }),
              plate("Movie Theater Nachos", "$10", 5, {
                description: "Tortilla chips with nacho cheese.",
                choices: [
                  {
                    label: "Add-ons",
                    items: [
                      { name: "Jalapeno", price: "$1.50" },
                      { name: "Extra cheese", price: "$1.50" },
                    ],
                  },
                ],
              }),
            ],
          },
        ],
      },
    ],
  },
  {
    id: "entrees",
    title: "Entrées",
    sections: [
      {
        blocks: [
          {
            items: [
              plate("Samosas", "$20", 25, {
                description:
                  "Served on a bed of plain or garlic chili crisp rice with a ramekin of olive and pickle medley and tamarind chutney.",
                choices: [
                  {
                    label: "Choice",
                    items: [
                      {
                        name: "Vegetable",
                        detail: "Potato, onion, peas, and cilantro. 100% vegetarian and vegan.",
                      },
                      { name: "Butter Chicken", detail: "Tender chicken marinated in Indian spices." },
                    ],
                  },
                ],
              }),
              plate("Bangers", "$20", 25, {
                description:
                  "Served on a bed of plain or garlic chili crisp rice with a ramekin of olive and pickle medley.",
                choices: [
                  {
                    label: "Choice",
                    items: [
                      {
                        name: "Extra Spicy Lamb Bangers",
                        detail:
                          "Spicy NZ lamb sausages infused with Fijian hot chilis. Juicy, bold, and not for the faint of heart.",
                      },
                      { name: "Plain Lamb Bangers", detail: "Non-spicy version." },
                      {
                        name: "Spicy Chicken Bangers",
                        detail:
                          "Spicy chicken sausages infused with Fijian hot chilis. Juicy, bold, and not for the faint of heart.",
                      },
                      { name: "Plain Chicken Bangers", detail: "Non-spicy version." },
                    ],
                  },
                ],
              }),
              plate("Medium Pesto Pizza", "$20", 30, {
                choices: [
                  {
                    label: "Cheese",
                    items: [{ name: "Mozzarella" }, { name: "Feta" }, { name: "Tex/Mex" }],
                  },
                  {
                    label: "Add toppings",
                    items: [
                      { name: "Chicken" },
                      { name: "Lamb" },
                      { name: "Bacon" },
                      { name: "Olives" },
                      { name: "Jalapeños" },
                    ],
                  },
                ],
              }),
              plate("Vegetarian Plate", "$20", 40, {
                description: "Seasoned potatoes on a bed of plain rice and a Mediterranean olive cup.",
              }),
              plate("Loaded Tators", "$20", 35, {
                description:
                  "Tator tots with three cheese blend, bacon bits, chives, and sour cream. Served with a banger and plain rice.",
                choices: [
                  {
                    label: "Add-ons",
                    items: [{ name: "Nacho Cheese" }, { name: "Jalapeno" }, { name: "Extra cheese" }],
                  },
                ],
              }),
            ],
          },
        ],
      },
    ],
  },
  {
    id: "dessert",
    title: "Dessert",
    sections: [
      {
        blocks: [
          {
            items: [
              drink(
                "A Very Canadian Slice of Chocolate Cake",
                "$10",
                "A cold, decadent chocolate cake slice with creamy chocolate frosting. A Canadian staple.",
              ),
            ],
          },
        ],
      },
    ],
  },
];

export const venueReview = [
  "Espresso and Grand Lemon Drop are listed under Martinis with no ingredients.",
  "Moscow Mule, Vodka Red Bull, and Cadillac Magarita have prices and no ingredients. Cadillac Magarita is the published spelling.",
  "Jager Bomb and Scoobie have prices and no ingredients.",
  "Wine lines show two amounts and do not say which is the glass or the bottle: Silver Gate Sauv Blanc $12 | $35, Unshackled Sauv Blanc $5 | $50, Silver Gate Cab Sauv $12 | $35, Freixenet $8 | $25. Confirm the $5.",
  "Corona, Coors Light is one $7 line. Elysian Space Dust IPA, Bodhizafa IPA is one $8 line. Confirm that each drink is that price.",
  "White Claw Surge says variety of flavors and does not name them. Suntory Minus-196 names strawberry, lemon, and peach.",
  "Medium Pesto Pizza lists cheese options and add-on toppings. It does not price the toppings or describe the pesto base.",
  "Entrée Loaded Tators lists Nacho Cheese, Jalapeno, and Extra cheese with a blank dollar sign. Those amounts were not copied from the $1.50 appetizer add-ons.",
  "Entrée Loaded Tators is served with a banger. The page does not say which banger.",
  "Vegetarian Plate names a Mediterranean olive cup and does not itemize it.",
  "Published spellings left as printed: Kettle One, Don Julio Resposado, Bharti Rye, Bodhizafa, Ameretto, Magarita, Mimosa’s, Jager.",
  "Kahlua Coffee Liqueur is listed under Rum.",
  "Dessert has no preparation time. Food times are only printed where the venue printed them.",
  "No allergens or availability were published, so none were added. The vegetarian and vegan line is only on the vegetable samosas.",
] as const;

export function menuItems(category: MenuCategory): MenuItem[] {
  return category.sections.flatMap((section) => section.blocks.flatMap((block) => [...block.items]));
}

export function countMenuItems(categories: readonly MenuCategory[] = menu): Record<MenuCategory["id"], number> {
  const count = (id: MenuCategory["id"]) => menuItems(categories.find((category) => category.id === id)!).length;
  return {
    drinks: count("drinks"),
    appetizers: count("appetizers"),
    entrees: count("entrees"),
    dessert: count("dessert"),
  };
}

function formatPrices(prices: readonly MenuPrice[]): string {
  return prices
    .map((price) => (price.label ? `${price.amount} ${price.label}` : price.amount))
    .join(" · ");
}

function choiceHtml(choice: MenuChoice): string {
  const detail = choice.detail ? ` ${escapeHtml(choice.detail)}` : "";
  const price = choice.price ? ` <span>${escapeHtml(choice.price)}</span>` : "";
  return `<li><b>${escapeHtml(choice.name)}</b>${price}${detail}</li>`;
}

function itemHtml(item: MenuItem): string {
  const time = item.minutes ? `<span>${item.minutes} minutes</span>` : "";
  const description = item.description ? `<p class="cook-desc">${escapeHtml(item.description)}</p>` : "";
  const choices = (item.choices ?? [])
    .map(
      (group) =>
        `<div class="cook-choices"><p>${escapeHtml(group.label)}</p><ul>${group.items.map(choiceHtml).join("")}</ul></div>`,
    )
    .join("");
  return `<article class="cook-item"><div class="cook-row"><p class="cook-name">${escapeHtml(item.name)}</p><p class="cook-price">${escapeHtml(formatPrices(item.prices))}${time}</p></div>${description}${choices}</article>`;
}

function categoryHtml(category: MenuCategory): string {
  const sections = category.sections
    .map((section) => {
      const heading = section.title ? `<h3>${escapeHtml(section.title)}</h3>` : "";
      const blocks = section.blocks
        .map((block) => {
          const kicker = block.title ? `<p class="cook-kicker">${escapeHtml(block.title)}</p>` : "";
          return `${kicker}${block.items.map(itemHtml).join("")}`;
        })
        .join("");
      return `<div class="cook-section">${heading}<div class="cook-panel">${blocks}</div></div>`;
    })
    .join("");
  return `<section class="cook-category" id="cook-${category.id}" aria-labelledby="cook-${category.id}-title"><h2 id="cook-${category.id}-title">${escapeHtml(category.title)}</h2>${sections}</section>`;
}

export function renderCookSection(): string {
  const jumps = menu
    .map(
      (category) =>
        `<a href="#${COOK_PAGE_ID}" data-cook-jump="cook-${category.id}">${escapeHtml(category.title)}</a>`,
    )
    .join("");
  const categories = menu.map(categoryHtml).join("");
  return `<section class="page interior-page cook-page" id="${COOK_PAGE_ID}"><div class="cook-media" id="cook-media" aria-hidden="true"><video id="cook-video" class="cook-video" muted loop playsinline preload="none" disablepictureinpicture></video><div class="cook-overlay"></div></div><div class="page-content cook-content"><p class="eyebrow">FOOD &amp; DRINKS</p><h1>${escapeHtml(COOK_PAGE_LABEL)}</h1><p class="cook-order">${escapeHtml(COOK_ORDER_NOTE)}</p><div class="cook-sticky"><nav class="cook-jumps" aria-label="Menu categories">${jumps}</nav><button type="button" class="cook-playback" id="cook-playback" aria-pressed="false" aria-label="Play background video">PLAY</button></div><div class="cook-menu" id="cook-menu">${categories}</div></div></section>`;
}
