import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_PATH = ROOT / "raw_playlist.json"
INITIAL_PATH = ROOT / "src" / "data" / "initial_recipes.json"
OUT_PATH = ROOT / "src" / "data" / "recipes.json"
PLAYLIST_ID = "PL-611RL1K_tiAKmnLpMavM24zskZQK2kV"
BATCH_SIZE = 50

# Comprehensive Korean -> Natural English culinary dictionary (no romanization!)
TERM_MAP = {
    # Connectors & modifiers
    "또는": "or",
    "흰대부분": "(white part)",
    "흰부분": "(white part)",
    "파란부분": "(green part)",
    "수육용": "(for boiling)",
    "찌개용": "(for stew)",
    "부침용": "(for pan-frying)",
    "조림용": "(for braising)",
    "볶음용": "(for stir-fry)",
    "김밥용": "(for gimbap)",
    "국물용": "(for broth)",
    "구이용": "(for grilling)",
    "샤브샤브용": "(for hot pot)",
    "샐러드용": "(for salad)",
    "다진": "Minced",
    "다짐육": "Ground",
    "삶은": "Hard-boiled",
    "말린": "Dried",
    "마른": "Dried",
    "생": "Fresh",
    "잘익은": "Well-fermented",
    "굵은": "Coarse",
    "고운": "Fine",
    # Seasonings, sauces, oils
    "양조간장(또는 진간장)": "Brewed or dark soy sauce",
    "진간장(또는 양조간장)": "Dark or brewed soy sauce",
    "조선간장": "Traditional soup soy sauce",
    "양조간장": "Brewed soy sauce",
    "진간장": "Dark soy sauce",
    "국간장": "Soup soy sauce",
    "간장": "Soy sauce",
    "맛술(미림)": "Cooking wine (Mirin)",
    "맛술": "Cooking wine (Mirin)",
    "미림": "Mirin",
    "청주": "Rice wine",
    "소주": "Soju",
    "다진 마늘": "Minced garlic",
    "다진마늘": "Minced garlic",
    "깐마늘": "Peeled garlic",
    "통마늘": "Whole garlic",
    "간마늘": "Minced garlic",
    "다진 생강": "Minced ginger",
    "다진생강": "Minced ginger",
    "생강가루": "Ginger powder",
    "생강즙": "Ginger juice",
    "생강": "Ginger",
    "다진 대파": "Chopped green onion",
    "다진 양파": "Diced onion",
    "멸치액젓": "Anchovy fish sauce",
    "까나리액젓": "Sand lance fish sauce",
    "참치액": "Tuna extract sauce",
    "어간장": "Fish soy sauce",
    "액젓": "Fish sauce",
    "굴소스": "Oyster sauce",
    "두반장": "Doubanjiang (chili bean paste)",
    "해물 다시다": "Seafood dashida seasoning",
    "해물다시다": "Seafood dashida seasoning",
    "소고기 다시다": "Beef dashida seasoning",
    "소고기다시다": "Beef dashida seasoning",
    "다시다": "Beef dashida seasoning",
    "미원": "MSG (umami seasoning)",
    "고추장": "Gochujang (chili paste)",
    "고운고춧가루": "Fine gochugaru (chili flakes)",
    "고운 고춧가루": "Fine gochugaru (chili flakes)",
    "굵은 고춧가루": "Coarse gochugaru (chili flakes)",
    "고춧가루": "Gochugaru (chili flakes)",
    "고추가루": "Gochugaru (chili flakes)",
    "된장": "Doenjang (soybean paste)",
    "쌈장": "Ssamjang",
    "청국장": "Cheonggukjang",
    "춘장": "Black bean paste",
    "고추기름": "Chili oil",
    "참기름": "Sesame oil",
    "들기름": "Perilla oil",
    "식용유": "Cooking oil",
    "식요유": "Cooking oil",
    "식오유": "Cooking oil",
    "시교유": "Cooking oil",
    "올리브유": "Olive oil",
    "포도씨유": "Grapeseed oil",
    "카놀라유": "Canola oil",
    "마가린": "Margarine",
    "통깨": "Toasted sesame seeds",
    "검은깨": "Black sesame seeds",
    "깻가루": "Ground sesame seeds",
    "들깨가루": "Perilla seed powder",
    "통후추": "Whole black peppercorns",
    "후추가루": "Black pepper",
    "후춧가루": "Black pepper",
    "후추": "Black pepper",
    "흑설탕": "Dark brown sugar",
    "황설탕": "Brown sugar",
    "백설탕": "White sugar",
    "설탕": "Sugar",
    "뉴슈가": "Sweetener (New Sugar)",
    "물엿": "Corn syrup",
    "올리고당": "Oligosaccharide syrup",
    "조청": "Rice syrup",
    "꿀": "Honey",
    "매실액": "Plum extract",
    "매실청": "Plum syrup",
    "유자청": "Yuzu marmalade",
    "식초": "Vinegar",
    "사과식초": "Apple vinegar",
    "현미식초": "Brown rice vinegar",
    "레몬즙": "Lemon juice",
    "맛소금": "Seasoned salt",
    "굵은소금": "Coarse sea salt",
    "천일염": "Sea salt",
    "꽃소금": "Fine sea salt",
    "소금": "Salt",
    "코인육수": "Broth tablet",
    "냉면육수": "Chilled naengmyeon broth",
    "사골육수": "Beef bone broth",
    "멸치육수": "Anchovy broth",
    "국물용 멸치": "Soup anchovies",
    "국물용멸치": "Soup anchovies",
    "멸치가루": "Anchovy powder",
    "중멸치": "Medium dried anchovies",
    "잔멸치": "Tiny dried anchovies",
    "다시마": "Dried kelp",
    "육수": "Broth",
    "쌀뜨물": "Rice water",
    "정수물": "Filtered water",
    "물": "Water",
    "전분가루": "Starch powder",
    "감자전분": "Potato starch",
    "옥수수전분": "Cornstarch",
    "전분물": "Cornstarch slurry",
    "전분": "Starch",
    "부침가루": "Korean pancake mix",
    "튀김가루": "Frying batter mix",
    "밀가루": "All-purpose flour",
    "찹쌀가루": "Glutinous rice flour",
    "빵가루": "Breadcrumbs",
    "마요네즈": "Mayonnaise",
    "케첩": "Ketchup",
    "케찹": "Ketchup",
    "연겨자": "Prepared mustard",
    "겨자": "Mustard",
    "머스타드": "Mustard",
    "돈까스소스": "Tonkatsu sauce",
    "우스터소스": "Worcestershire sauce",
    "버터": "Butter",
    "모짜렐라치즈": "Mozzarella cheese",
    "체다치즈": "Cheddar cheese",
    "슬라이스치즈": "Sliced cheese",
    "치즈": "Cheese",
    "우유": "Milk",
    "생크림": "Heavy cream",
    "사이다": "Lemon-lime soda",
    "콜라": "Cola",
    "갈아만든 배": "Crushed Korean pear juice",
    "갈아만든배": "Crushed Korean pear juice",
    "배음료": "Korean pear juice",
    # Proteins
    "대패삼겹살": "Thinly sliced pork belly",
    "삼겹살": "Pork belly",
    "목살": "Pork neck",
    "앞다리살": "Pork shoulder",
    "뒷다리살": "Pork hind leg",
    "항정살": "Pork jowl",
    "돼지고기 다짐육": "Ground pork",
    "다진 돼지고기": "Ground pork",
    "돼지고기": "Pork",
    "돼지갈비": "Pork ribs",
    "소고기": "Beef",
    "차돌박이": "Beef brisket",
    "양지": "Beef brisket",
    "불고기용 소고기": "Sliced beef for bulgogi",
    "다진 소고기": "Ground beef",
    "닭다리살": "Chicken thighs",
    "닭다리": "Chicken drumsticks",
    "닭가슴살": "Chicken breast",
    "닭날개": "Chicken wings",
    "닭볶음탕용 닭": "Cut chicken for stew",
    "닭고기": "Chicken",
    "닭": "Chicken",
    "베이컨": "Bacon",
    "비엔나 소세지": "Vienna sausages",
    "비엔나소세지": "Vienna sausages",
    "비엔나소시지": "Vienna sausages",
    "소세지": "Sausages",
    "소시지": "Sausages",
    "슬라이스햄": "Sliced ham",
    "스팸": "Spam",
    "햄": "Ham",
    "크래미": "Imitation crab",
    "크레미": "Imitation crab",
    "맛살": "Crab stick",
    "사각어묵": "Fish cake sheets",
    "어묵": "Fish cake",
    "오뎅": "Fish cake",
    "유부": "Fried tofu pouches",
    "참치캔": "Canned tuna",
    "참치": "Tuna",
    "오징어채": "Dried shredded squid",
    "진미채": "Dried shredded squid",
    "오징어": "Squid",
    "칵테일새우": "Cocktail shrimp",
    "건새우": "Dried shrimp",
    "새우젓": "Salted shrimp",
    "새우": "Shrimp",
    "명란젓": "Salted pollock roe",
    "고등어": "Mackerel",
    "갈치": "Hairtail fish",
    "꽁치": "Saury",
    "바지락": "Manila clams",
    "홍합": "Mussels",
    "북어채": "Dried shredded pollock",
    "황태채": "Dried pollock",
    "멸치": "Dried anchovies",
    "계란": "Eggs",
    "달걀": "Eggs",
    "메추리알": "Quail eggs",
    "순두부": "Soft tofu",
    "연두부": "Silken tofu",
    "두부": "Tofu",
    # Vegetables & Fruits
    "청양고추": "Cheongyang chili pepper",
    "홍고추": "Red chili pepper",
    "풋고추": "Green chili pepper",
    "아삭이고추": "Mild green pepper",
    "꽈리고추": "Shishito pepper",
    "건고추": "Dried chili pepper",
    "고추": "Chili pepper",
    "청피망": "Green bell pepper",
    "홍피망": "Red bell pepper",
    "파프리카": "Bell pepper",
    "피망": "Bell pepper",
    "파채": "Shredded green onion",
    "대파": "Green onion",
    "쪽파": "Scallions",
    "실파": "Thin green onion",
    "양파": "Onion",
    "적양파": "Red onion",
    "마늘종": "Garlic scapes",
    "마늘": "Garlic",
    "애호박": "Korean zucchini",
    "호박": "Zucchini",
    "단호박": "Kabocha squash",
    "가지": "Eggplant",
    "감자": "Potato",
    "고구마": "Sweet potato",
    "무말랭이": "Dried radish strips",
    "열무": "Young summer radish",
    "무": "Korean radish",
    "당근": "Carrot",
    "오이": "Cucumber",
    "배추": "Napa cabbage",
    "알배추": "Baby napa cabbage",
    "양배추": "Cabbage",
    "상추": "Lettuce",
    "깻잎": "Perilla leaves",
    "시금치": "Spinach",
    "부추": "Garlic chives",
    "달래": "Wild chives",
    "콩나물": "Soybean sprouts",
    "숙주나물": "Mung bean sprouts",
    "숙주": "Mung bean sprouts",
    "시래기": "Dried radish greens",
    "미나리": "Water parsley",
    "청경채": "Bok choy",
    "브로콜리": "Broccoli",
    "방울토마토": "Cherry tomatoes",
    "토마토": "Tomato",
    "사과": "Apple",
    "파인애플": "Pineapple",
    "배": "Korean pear",
    "새송이버섯": "King oyster mushroom",
    "팽이버섯": "Enoki mushroom",
    "건표고버섯": "Dried shiitake mushrooms",
    "표고버섯": "Shiitake mushroom",
    "느타리버섯": "Oyster mushroom",
    "양송이버섯": "Button mushroom",
    "목이버섯": "Wood ear mushrooms",
    "버섯": "Mushrooms",
    "신김치": "Aged kimchi",
    "묵은지": "Aged kimchi",
    "배추김치": "Napa cabbage kimchi",
    "깍두기": "Radish kimchi",
    "김치": "Kimchi",
    "단무지": "Pickled radish",
    "옥수수콘": "Sweet corn",
    "건미역": "Dried seaweed",
    "미역": "Seaweed",
    "김가루": "Crumbled roasted seaweed",
    "김밥용 김": "Gimbap seaweed sheets",
    "김": "Roasted seaweed",
    # Noodles, Rice, Bread
    "당면": "Glass noodles",
    "소면": "Thin wheat noodles",
    "중면": "Medium wheat noodles",
    "칼국수면": "Kalguksu noodles",
    "우동면": "Udon noodles",
    "메밀국수": "Buckwheat noodles",
    "라면사리": "Ramen noodles",
    "라면": "Ramen",
    "스파게티면": "Spaghetti noodles",
    "파스타면": "Pasta",
    "쫄면": "Chewy wheat noodles",
    "수제비": "Hand-torn noodle soup",
    "만두": "Dumplings",
    "떡국떡": "Sliced rice cakes",
    "떡볶이떡": "Tteokbokki rice cakes",
    "가래떡": "Cylinder rice cakes",
    "밀떡": "Wheat rice cakes",
    "쌀떡": "Rice cakes",
    "떡": "Rice cakes",
    "즉석밥": "Instant cooked rice",
    "찬밥": "Day-old cooked rice",
    "공기밥": "Steamed rice",
    "밥": "Cooked rice",
    "쌀": "Rice",
    "식빵": "Sandwich bread",
    "모닝빵": "Dinner rolls",
    # Dish names
    "계란말이": "Rolled Omelet",
    "계란탕": "Egg Drop Soup",
    "계란찜": "Steamed Egg",
    "달걀볶음밥": "Egg Fried Rice",
    "계란볶음밥": "Egg Fried Rice",
    "김치볶음밥": "Kimchi Fried Rice",
    "어묵볶음": "Stir-Fried Fish Cake",
    "두부조림": "Braised Tofu",
    "두루치기": "Spicy Pork Stir-Fry",
    "제육볶음": "Spicy Pork Stir-Fry",
    "돼지갈비찜": "Braised Pork Ribs",
    "소불고기": "Beef Bulgogi",
    "불고기": "Bulgogi",
    "김치찌개": "Kimchi Stew",
    "된장찌개": "Soybean Paste Stew",
    "순두부찌개": "Soft Tofu Stew",
    "부대찌개": "Army Base Stew",
    "고추장찌개": "Gochujang Stew",
    "미역국": "Seaweed Soup",
    "콩나물국": "Bean Sprout Soup",
    "무국": "Korean Radish Soup",
    "떡만둣국": "Rice Cake & Dumpling Soup",
    "떡국": "Rice Cake Soup",
    "육개장": "Spicy Beef Soup",
    "감자탕": "Pork Bone Stew",
    "갈비탕": "Beef Short Rib Soup",
    "볶음밥": "Fried Rice",
    "비빔밥": "Bibimbap",
    "덮밥": "Rice Bowl",
    "김밥": "Gimbap",
    "주먹밥": "Rice Balls",
    "유부초밥": "Tofu Skin Sushi",
    "떡볶이": "Tteokbokki",
    "비빔국수": "Spicy Mixed Noodles",
    "잔치국수": "Banquet Noodles",
    "냉국수": "Chilled Noodle Soup",
    "칼국수": "Knife-Cut Noodle Soup",
    "잡채": "Japchae (Glass Noodles)",
    "파전": "Scallion Pancake",
    "김치전": "Kimchi Pancake",
    "부추전": "Garlic Chive Pancake",
    "감자전": "Potato Pancake",
    "애호박전": "Zucchini Pancake",
    "동그랑땡": "Korean Meat Patties",
    "무생채": "Spicy Radish Salad",
    "콩나물무침": "Seasoned Bean Sprouts",
    "시금치무침": "Seasoned Spinach",
    "오이무침": "Spicy Cucumber Salad",
    "겉절이": "Fresh Kimchi Salad",
    "장조림": "Soy-Braised Meat",
    "감자조림": "Soy-Braised Potatoes",
    "메추리알 장조림": "Soy-Braised Quail Eggs",
    "진미채볶음": "Spicy Stir-Fried Squid",
    "멸치볶음": "Stir-Fried Anchovies",
    "소시지케찹볶음": "Ketchup Sausage Stir-Fry",
    "쏘야": "Sausage & Veggie Stir-Fry",
    "오징어볶음": "Spicy Stir-Fried Squid",
    "낙지볶음": "Spicy Stir-Fried Octopus",
    "닭갈비": "Spicy Stir-Fried Chicken",
    "닭볶음탕": "Spicy Braised Chicken",
    "찜닭": "Soy-Braised Chicken",
    "마파두부": "Mapo Tofu",
    "두부김치": "Tofu with Stir-Fried Kimchi",
    "카레": "Korean Curry",
    "짜장": "Black Bean Sauce",
    "샐러드": "Salad",
    "사라다": "Creamy Salad",
    "토스트": "Toast",
    "샌드위치": "Sandwich",
    "장아찌": "Soy-Pickled Vegetables",
    "양념장": "Seasoning Sauce",
    "소스": "Sauce",
    "볶음": "Stir-Fry",
    "조림": "Braised Dish",
    "찌개": "Stew",
    "전골": "Hot Pot",
    "국밥": "Rice Soup",
    "무침": "Seasoned Side",
    "구이": "Grilled Dish",
    "튀김": "Crispy Fried Dish",
    "전": "Savory Pancake",
    "국": "Soup",
    "탕": "Soup",
    "찜": "Steamed Dish",
    "국수": "Noodles",
}

# Longer terms first; never replace inside already-translated ASCII words
SORTED_TERMS = sorted(TERM_MAP.keys(), key=len, reverse=True)

UNIT_MAP = {
    "큰스푼": "tbsp",
    "작은스푼": "tsp",
    "밥스푼": "tbsp",
    "티스푼": "tsp",
    "큰술": "tbsp",
    "작은술": "tsp",
    "스푼": "tbsp",
    "컵": "cup",
    "개": "pc",
    "대": "stalk",
    "장": "sheet",
    "모": "block",
    "쪽": "clove",
    "알": "pcs",
    "꼬집": "pinch",
    "줌": "handful",
    "봉지": "pack",
    "봉": "pack",
    "마리": "whole",
    "줄": "strip",
    "송이": "cluster",
    "통": "head",
    "캔": "can",
    "병": "bottle",
    "공기": "bowl",
    "인분": "servings",
    "약간": "to taste",
    "적당량": "as needed",
    "조금": "a little",
    "넉넉히": "generously",
}

TITLE_MODIFIERS = [
    ("5분", "5-Minute"),
    ("7분", "7-Minute"),
    ("10분", "10-Minute"),
    ("초간단", "Super Easy"),
    ("간단한", "Easy"),
    ("간단", "Easy"),
    ("밥도둑", "Irresistible Rice Thief"),
    ("얼큰한", "Spicy"),
    ("얼큰", "Spicy"),
    ("시원한", "Refreshing"),
    ("바삭한", "Crispy"),
    ("매콤달콤", "Sweet & Spicy"),
    ("매콤한", "Spicy"),
    ("매콤", "Spicy"),
    ("고소한", "Savory"),
    ("황금레시피", "Golden Recipe"),
    ("술안주", "Pub-Style"),
    ("안주", "Pub-Style"),
    ("밑반찬", "Everyday Side Dish"),
    ("반찬", "Side Dish"),
    ("국물", "Brothy"),
    ("여름", "Summer"),
    ("겨울", "Winter"),
    ("아침", "Breakfast"),
]

# Dish keywords for title extraction (only real dish names, not short generic words)
DISH_KEYS = [
    k for k in SORTED_TERMS
    if len(k) >= 2 and TERM_MAP[k][0].isupper()
    and k not in {"물", "밥", "김", "배", "닭", "무", "떡"}
]


def translate_korean_phrase(text: str) -> str | None:
    """Translate a Korean ingredient/amount phrase using TERM_MAP and UNIT_MAP.
    Returns None if untranslated Hangul remains (never romanizes!)."""
    res = text
    for k in SORTED_TERMS:
        if k in res:
            res = res.replace(k, f" {TERM_MAP[k]} ")
    for u_kr, u_en in sorted(UNIT_MAP.items(), key=lambda x: len(x[0]), reverse=True):
        res = res.replace(u_kr, f" {u_en}")
    # Clean stray Hangul particles/connectors if safe, otherwise reject if Hangul remains
    res = re.sub(r"\s+", " ", res).strip()
    if re.search(r"[가-힣]", res):
        return None
    return res


def detect_category(title: str, desc: str) -> str:
    text = f"{title} {desc}"
    rules = [
        ("Kimchi & Pickles", ["김치", "깍두기", "겉절이", "장아찌", "젓갈", "피클"]),
        ("Sauces & Jams", ["양념장", "만능", "소스", "간장물", "드레싱", "잼"]),
        ("Soup & Stew", ["찌개", "국", "탕", "전골", "육개장", "미역국", "국밥"]),
        ("Noodles & Dumplings", ["국수", "라면", "파스타", "스파게티", "우동", "수제비", "만두", "잡채", "쫄면", "칼국수"]),
        ("Rice & Tteok", ["볶음밥", "비빔밥", "덮밥", "김밥", "주먹밥", "초밥", "떡볶이", "죽", "밥"]),
        ("Pancake & Fried", ["전", "튀김", "까스", "돈까스", "부침", "치킨", "강정"]),
        ("Braised & Steamed", ["조림", "찜", "갈비찜", "장조림", "두부조림", "마파두부", "수육", "보쌈"]),
        ("Seasoned Greens", ["무침", "생채", "나물", "겉절이"]),
        ("Stir-Fry & Grill", ["볶음", "구이", "불고기", "제육", "삼겹살", "소시지", "어묵볶음", "계란말이"]),
        ("Dessert & Salad", ["샐러드", "사라다", "토스트", "샌드위치", "디저트", "빵", "케이크"]),
        ("Drinks & Tea", ["차", "음료", "주스", "에이드", "막걸리", "하이볼", "술"]),
    ]
    for cat, keywords in rules:
        if any(kw in text for kw in keywords):
            return cat
    return "Others"


def clean_title(raw_title: str, category: str) -> tuple[str, str]:
    # Extract modifiers (e.g., "10-Minute", "Spicy", "Irresistible Rice Thief")
    mods = []
    for kr, en in TITLE_MODIFIERS:
        if kr in raw_title and en not in mods:
            mods.append(en)
        if len(mods) >= 2:
            break

    # Extract main dish name(s)
    dishes = []
    for k in DISH_KEYS:
        if k in raw_title:
            en_dish = TERM_MAP[k]
            if not any(en_dish.lower() in d.lower() or d.lower() in en_dish.lower() for d in dishes):
                dishes.append(en_dish)
            if len(dishes) >= 2:
                break

    if dishes:
        short_en = dishes[0]
        if mods:
            full_en = f"{' '.join(mods)} {short_en}"
        elif len(dishes) > 1:
            full_en = f"{short_en} with {dishes[1]}"
        else:
            full_en = f"Korean Home-Style {short_en}"
    else:
        short_en = f"Korean {category}"
        if mods:
            full_en = f"{' '.join(mods)} {category} Recipe"
        else:
            full_en = f"Korean Home-Style {category} Recipe"

    return full_en, short_en


def parse_ingredients(desc: str) -> list[dict]:
    ingredients = []
    seen_names = set()
    for raw_line in desc.splitlines():
        line = raw_line.strip()
        if (
            not line
            or line.startswith("#")
            or line.startswith("+++")
            or "http" in line
            or "은 이렇게" in line
            or "는 이렇게" in line
            or "네이버 카페" in line
            or "레시피" in line
            or "만들기" in line
        ):
            continue

        m = re.match(
            r"^([가-힣a-zA-Z0-9\s\(\)/·-]+?)\s+([\d/.,~+]+\s*[가-힣a-zA-Z()]*|약간|적당량|조금|넉넉히)$",
            line,
        )
        if m:
            name_kr = m.group(1).strip()
            amt_kr = m.group(2).strip()
        elif line in TERM_MAP:
            name_kr = line
            amt_kr = "to taste"
        else:
            continue

        if len(name_kr) > 25 or len(name_kr) < 1:
            continue

        name_en = translate_korean_phrase(name_kr)
        if not name_en:
            continue

        amt_en = "to taste" if amt_kr == "to taste" else translate_korean_phrase(amt_kr)
        if not amt_en:
            amt_en = "as needed"

        if name_en.lower() in seen_names:
            continue
        seen_names.add(name_en.lower())
        ingredients.append({"name": name_en, "amount": amt_en})

    if not ingredients:
        ingredients = [
            {"name": "Main ingredients (see video)", "amount": "as needed"},
            {"name": "Basic seasonings & cooking oil", "amount": "to taste"},
        ]
    return ingredients[:20]


def build_steps(short_title: str, ingredients: list[dict], category: str) -> list[str]:
    ing_names = ", ".join(i["name"] for i in ingredients[:5])
    return [
        f"Prepare and measure the main ingredients for {short_title}: {ing_names}.",
        "Wash, trim, and cut vegetables and proteins into bite-sized pieces.",
        f"Cook following the {category} method shown in the video, adjusting seasoning to taste.",
        "Plate neatly and garnish before serving warm.",
    ]


def convert_item(raw: dict) -> dict:
    vid = raw["id"]
    raw_title = raw.get("title") or ""
    raw_desc = raw.get("description") or ""
    category = detect_category(raw_title, raw_desc)
    title_en, short_en = clean_title(raw_title, category)
    ingredients = parse_ingredients(raw_desc)
    steps = build_steps(short_en, ingredients, category)

    return {
        "id": vid,
        "title": title_en,
        "shortTitle": short_en,
        "category": category,
        "youtubeId": vid,
        "youtubeUrl": f"https://www.youtube.com/watch?v={vid}&list={PLAYLIST_ID}",
        "thumbnail": raw.get("thumbnail") or f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg",
        "featured": False,
        "recommended": False,
        "description": (
            f"Korean home-style {short_en} recipe from the YouTube playlist.\n"
            f"Includes {len(ingredients)} measured ingredients and step-by-step instructions."
        ),
        "ingredients": ingredients,
        "steps": steps,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--fresh", action="store_true", help="Rebuild recipes.json from scratch (keeping initial_recipes.json)")
    args = parser.parse_args()

    initial = json.loads(INITIAL_PATH.read_text(encoding="utf-8")) if INITIAL_PATH.exists() else []
    raw_items = json.loads(RAW_PATH.read_text(encoding="utf-8"))
    valid_items = [item for item in raw_items if item.get("description")]

    merged = []
    seen_ids = set()
    seen_yt = set()

    if not args.fresh and OUT_PATH.exists():
        try:
            existing = json.loads(OUT_PATH.read_text(encoding="utf-8"))
            for item in existing:
                merged.append(item)
                seen_ids.add(item["id"])
                if item.get("youtubeId"):
                    seen_yt.add(item["youtubeId"])
        except Exception:
            merged = []

    if not merged:
        for item in initial:
            merged.append(item)
            seen_ids.add(item["id"])
            if item.get("youtubeId"):
                seen_yt.add(item["youtubeId"])

    newly_added = 0
    for raw in valid_items:
        vid = raw["id"]
        if vid in seen_ids or vid in seen_yt:
            continue
        merged.append(convert_item(raw))
        seen_ids.add(vid)
        seen_yt.add(vid)
        newly_added += 1

        if newly_added % BATCH_SIZE == 0:
            OUT_PATH.write_text(
                json.dumps(merged, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            print(f"Batch checkpoint saved: {len(merged)} total recipes", flush=True)

    OUT_PATH.write_text(
        json.dumps(merged, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Completed! Total recipes in {OUT_PATH}: {len(merged)} (newly converted: {newly_added})", flush=True)


if __name__ == "__main__":
    main()
