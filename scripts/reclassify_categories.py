import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RECIPES_PATH = ROOT / "src" / "data" / "recipes.json"
RAW_PATH = ROOT / "raw_playlist.json"

NEW_CATEGORIES = [
    "Meat",
    "Seafood & Fish",
    "Rice",
    "Rice Cakes",
    "Noodles",
    "Tofu & Eggs",
    "Vegetables",
    "Kimchi & Pickles",
    "Korean Pancakes",
    "Braised",
    "Stir-Fry",
    "Soups & Stews",
    "Sauces & Marinades",
    "Side Dishes for Rice",
    "Salad & Cold",
    "Drinks & Bar Bites",
]


def classify_recipe(recipe: dict, raw_entry: dict | None) -> list[str]:
    title_en = (recipe.get("title") or "").lower()
    short_en = (recipe.get("shortTitle") or "").lower()
    desc_en = (recipe.get("description") or "").lower()
    ko_kw = (recipe.get("searchKeywordsKo") or "").lower()
    ing_names = " ".join(i.get("name", "").lower() for i in recipe.get("ingredients", []))
    raw_title = (raw_entry.get("title") or "").lower() if raw_entry else ""
    raw_desc = (raw_entry.get("description") or "").lower() if raw_entry else ""

    title_only = f"{title_en} {short_en} {raw_title}"
    first_ing = (recipe.get("ingredients", [{}])[0].get("name", "") if recipe.get("ingredients") else "").lower()
    title_all = f"{title_en} {short_en} {ko_kw} {raw_title}"
    full_all = f"{title_all} {desc_en} {ing_names} {raw_desc}"

    cats: list[str] = []

    def add(cat: str) -> None:
        if cat not in cats:
            cats.append(cat)

    # 0. Fish cake (어묵 / 오뎅) -> Side Dishes for Rice + (Soups & Stews or Stir-Fry), NEVER Meat / Seafood & Fish / Rice Cakes
    is_fish_cake = any(
        kw in title_only for kw in ["fish cake", "어묵", "오뎅"]
    ) or any(kw in first_ing for kw in ["fish cake"])
    if is_fish_cake:
        add("Side Dishes for Rice")
        if any(kw in title_only for kw in ["soup", "stew", "탕", "국", "전골", "찌개"]):
            add("Soups & Stews")
        else:
            add("Stir-Fry")
        return cats[:2]

    # 1. Meat (STRICT: only when real meat is in the title or is the #1 main ingredient, and NOT a non-meat main dish)
    first_ing_meat_clean = (
        first_ing.replace("beef dashida", "")
        .replace("beef stock", "")
        .replace("beef broth", "")
        .replace("chicken stock", "")
        .replace("chicken broth", "")
        .replace("pork broth", "")
    )
    meat_title_kws = [
        "pork", "beef", "chicken", "duck", "bacon", "sausage", "spam", "ham",
        "bulgogi", "galbi", "samgyeopsal", "jeyuk", "ribs",
        "돼지", "소고기", "쇠고기", "닭", "오리", "삼겹", "목살", "갈비", "제육",
        "불고기", "소시지", "소세지", "베이컨", "스팸", "햄", "닭발", "껍데기",
        "두루치기", "수육", "보쌈", "족발", "차돌", "대패", "항정", "가브리",
    ]
    meat_ing_kws = [
        "pork", "beef", "chicken", "duck", "bacon", "sausage", "spam", "ham",
    ]
    non_meat_main = any(
        kw in title_only
        for kw in [
            "eggplant", "spinach", "bean sprout", "rolled omelet", "steamed egg",
            "braised tofu", "kimchi", "radish", "zucchini", "cucumber", "chive",
            "가지", "시금치", "콩나물", "계란말이", "계란찜", "두부조림", "무조림",
            "오이", "부추", "겉절이", "장아찌", "깍두기",
        ]
    ) and not any(kw in title_only for kw in meat_title_kws)
    if not non_meat_main and (
        any(kw in title_only for kw in meat_title_kws)
        or any(kw in first_ing_meat_clean for kw in meat_ing_kws)
    ):
        add("Meat")

    # 2. Seafood & Fish (only real seafood/fish dishes by title or #1 main ingredient; exclude broths, fish sauces, salted shrimp, fish cake, imitation crab, gimbap seaweed)
    title_only = f"{title_en} {short_en} {raw_title}"
    title_clean = (
        title_only.replace("fish cake", "")
        .replace("fish sauce", "")
        .replace("oyster sauce", "")
        .replace("tuna extract", "")
        .replace("salted shrimp", "")
        .replace("anchovy broth", "")
        .replace("imitation crab", "")
        .replace("crab stick", "")
        .replace("생선없이", "")
        .replace("생선 없이", "")
        .replace("어묵", "")
        .replace("오뎅", "")
        .replace("새우젓", "")
        .replace("멸치육수", "")
        .replace("굴소스", "")
        .replace("맛살", "")
        .replace("크래미", "")
        .replace("김치", "")
        .replace("김밥", "")
        .replace("gimbap", "")
        .replace("kimbap", "")
        .replace("kimchi", "")
    )
    first_ing = (recipe.get("ingredients", [{}])[0].get("name", "") if recipe.get("ingredients") else "").lower()
    first_ing_clean = (
        first_ing.replace("anchovy fish sauce", "")
        .replace("sand lance fish sauce", "")
        .replace("fish sauce", "")
        .replace("tuna extract sauce", "")
        .replace("fish soy sauce", "")
        .replace("oyster sauce", "")
        .replace("salted shrimp", "")
        .replace("soup anchovies", "")
        .replace("anchovy broth", "")
        .replace("dried anchovies", "")
        .replace("dried shrimp", "")
        .replace("fish cake", "")
        .replace("imitation crab", "")
        .replace("crab stick", "")
        .replace("gimbap roasted seaweed", "")
        .replace("gimbap seaweed sheets", "")
        .replace("roasted seaweed", "")
        .replace("dried kelp", "")
        .replace("kelp", "")
        .replace("seaweed", "")
    )
    seafood_title_kws = [
        "squid", "octopus", "shrimp", "prawn", "clam", "mussel", "scallop",
        "abalone", "crab", "mackerel", "hairtail", "saury", "pollock", "cod",
        "salmon", "canned tuna", "tuna", "sea snail", "eel", "croaker",
        "flounder", "anchovy stir-fry", "stir-fried anchov", "seaweed soup",
        "seaweed stem", "pollock roe", "fish",
        "오징어", "낙지", "쭈꾸미", "주꾸미", "문어", "새우", "바지락", "조개",
        "홍합", "꼬막", "가리비", "전복", "꽃게", "게장", "대게", "고등어",
        "갈치", "꽁치", "명태", "동태", "생태", "코다리", "황태", "북어",
        "대구", "연어", "참치", "조기", "굴비", "가자미", "장어", "아구", "아귀",
        "삼치", "방어", "전어", "생선", "골뱅이", "진미채", "멸치볶음", "잔멸치",
        "명란", "알탕", "미역국", "미역줄기", "미역무침", "매생이", "파래", "톳",
        "김무침", "김자반", "굴국", "굴전", "굴밥", "굴무침",
    ]
    seafood_main_kws = [
        "squid", "octopus", "shrimp", "prawn", "clam", "mussel", "scallop",
        "abalone", "crab", "mackerel", "hairtail", "saury", "pollock", "cod",
        "salmon", "canned tuna", "tuna", "sea snail", "eel", "croaker",
        "flounder", "pollock roe",
    ]
    if any(kw in title_clean for kw in seafood_title_kws) or any(
        kw in first_ing_clean for kw in seafood_main_kws
    ):
        add("Seafood & Fish")

    # 3. Rice
    if any(
        kw in title_all
        for kw in [
            "rice", "bibimbap", "gimbap", "sushi", "porridge",
            "볶음밥", "비빔밥", "덮밥", "김밥", "주먹밥", "초밥", "국밥", "죽", "밥",
        ]
    ) and "rice cake" not in title_all:
        add("Rice")
    elif any(kw in title_all for kw in ["rice bowl", "fried rice", "seaweed rice rolls"]):
        add("Rice")

    # 4. Rice Cakes (exclude fish cake!)
    if any(
        kw in title_only
        for kw in [
            "rice cake", "tteok",
            "떡볶이", "떡국", "떡만둣국", "가래떡", "밀떡", "쌀떡",
        ]
    ):
        add("Rice Cakes")

    # 5. Noodles
    if any(
        kw in title_all
        for kw in [
            "noodle", "ramen", "pasta", "spaghetti", "udon", "sujebi", "dumpling",
            "japchae", "국수", "라면", "파스타", "스파게티", "우동", "수제비", "만두", "잡채", "쫄면", "칼국수",
        ]
    ) or any(kw in ing_names for kw in ["wheat noodles", "glass noodles", "ramen", "udon", "spaghetti", "dumplings"]):
        add("Noodles")

    # 6. Tofu & Eggs
    if any(
        kw in title_all
        for kw in ["tofu", "egg", "omelet", "두부", "순두부", "계란", "달걀", "메추리알"]
    ) or any(kw in ing_names for kw in ["tofu", "eggs", "quail eggs"]):
        add("Tofu & Eggs")

    # 7. Vegetables
    if any(
        kw in title_all
        for kw in [
            "radish", "zucchini", "eggplant", "spinach", "bean sprout", "chive",
            "potato", "cucumber", "cabbage", "mushroom", "scallion", "green onion",
            "무생채", "애호박", "가지", "시금치", "콩나물", "부추", "감자", "오이", "양배추", "버섯", "나물", "무침",
        ]
    ):
        add("Vegetables")

    # 8. Kimchi & Pickles
    if any(
        kw in title_all
        for kw in ["kimchi", "pickle", "pickling", "김치", "깍두기", "겉절이", "장아찌", "무말랭이", "피클"]
    ) or any(kw in ing_names for kw in ["kimchi", "radish kimchi", "pickled radish"]):
        add("Kimchi & Pickles")

    # 9. Korean Pancakes
    if any(
        kw in title_all
        for kw in [
            "pancake", "jeon", "buchimgae", "pajeon", "kimchijeon", "bindaetteok",
            "전", "부침개", "부침", "파전", "김치전", "빈대떡", "감자전", "호떡",
            "육전", "동그랑땡", "애호박전",
        ]
    ):
        add("Korean Pancakes")

    # 10. Braised
    if any(
        kw in title_all
        for kw in [
            "braised", "jorim", "galbijjim", "jjim", "simmer",
            "조림", "갈비찜", "장조림", "닭볶음탕", "두부조림", "감자조림",
            "고등어조림", "갈치조림", "연근조림", "찜",
        ]
    ):
        add("Braised")

    # 11. Stir-Fry
    if any(
        kw in title_all
        for kw in [
            "stir-fry", "stir-fried", "bokkeum", "bulgogi", "japchae",
            "볶음", "제육", "불고기", "두루치기", "잡채", "콩불", "쏘야",
        ]
    ):
        add("Stir-Fry")

    # 12. Soups & Stews
    if any(
        kw in title_all
        for kw in [
            "soup", "stew", "jjigae", "hot pot", "broth",
            "찌개", "국", "탕", "전골", "육개장", "미역국", "국밥",
        ]
    ) and "noodle soup" not in title_all:
        add("Soups & Stews")
    elif any(kw in title_all for kw in ["noodle soup", "sujebi", "수제비"]):
        add("Soups & Stews")

    # 13. Sauces & Marinades
    if any(
        kw in title_all
        for kw in [
            "sauce", "marinade", "paste", "seasoning", "jam", "dressing",
            "양념장", "양념", "만능", "소스", "다대기", "다진양념", "간장물", "드레싱", "잼", "초장", "쌈장", "비빔장",
        ]
    ):
        add("Sauces & Marinades")

    # 14. Side Dishes for Rice
    if any(
        kw in title_all
        for kw in [
            "side dish", "banchan", "muchim", "namul", "jangajji", "braised", "jorim",
            "반찬", "밑반찬", "밥반찬", "밥도둑", "무침", "나물", "조림", "장아찌",
            "멸치볶음", "진미채", "어묵볶음", "콩자반", "시금치", "무생채", "감자채",
            "계란말이", "계란찜", "소시지",
        ]
    ):
        add("Side Dishes for Rice")

    # 15. Salad & Cold
    if any(
        kw in title_all
        for kw in [
            "salad", "chilled", "cold", "mixed noodle", "radish salad",
            "샐러드", "사라다", "냉국수", "비빔국수", "무생채", "오이무침", "겉절이", "냉면",
        ]
    ):
        add("Salad & Cold")

    # 16. Drinks & Bar Bites (Drinks + ALL Bar Bites / Pub Food!)
    if any(
        kw in title_all
        for kw in [
            "drink", "tea", "soda", "cola", "pickling",
            "pub-style", "bar", "beer", "pancake", "fried", "crispy",
            "spicy pork", "pork belly", "sausage", "chicken", "tofu & kimchi",
            "tofu with stir-fried kimchi", "dried", "squid", "octopus",
            "술안주", "안주", "맥주", "막걸리", "전", "부침", "튀김", "제육",
            "골뱅이", "닭발", "껍데기", "소시지", "소세지", "쏘야", "두부김치",
            "진미채", "오징어", "어묵탕", "치킨", "강정", "차", "음료",
        ]
    ):
        add("Drinks & Bar Bites")

    if not cats:
        add("Side Dishes for Rice")

    # Limit to the 1-2 most core categories per recipe
    return cats[:2]


def main() -> None:
    recipes = json.loads(RECIPES_PATH.read_text(encoding="utf-8"))
    raw_items = json.loads(RAW_PATH.read_text(encoding="utf-8"))
    raw_map = {item["id"]: item for item in raw_items if item.get("id")}

    counts = Counter()
    multi_count = 0

    for r in recipes:
        vid = r.get("youtubeId") or r.get("id")
        cats = classify_recipe(r, raw_map.get(vid))
        r["categories"] = cats
        r["category"] = cats[0]
        if len(cats) > 1:
            multi_count += 1
        for c in cats:
            counts[c] += 1

    RECIPES_PATH.write_text(
        json.dumps(recipes, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(f"Reclassified {len(recipes)} recipes ({multi_count} belong to multiple categories).")
    for c in NEW_CATEGORIES:
        print(f"  {c}: {counts[c]}")


if __name__ == "__main__":
    main()
