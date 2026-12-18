import os
import json
import time
from io import BytesIO
from pathlib import Path
from dotenv import load_dotenv
from PIL import Image
from google import genai
from google.genai import types

# 1. .env 파일에서 GEMINI_API_KEY 불러오기
load_dotenv(Path(__file__).resolve().parent / ".env")
API_KEY = os.getenv("GEMINI_API_KEY")
if not API_KEY:
    raise ValueError(".env 파일에 GEMINI_API_KEY가 설정되어 있지 않습니다.")

client = genai.Client(api_key=API_KEY)

# 2. 경로 및 테스트 설정 (프로젝트 구조에 맞게 설정됨)
RECIPES_JSON_PATH = Path(__file__).resolve().parent / "src" / "data" / "recipes.json"
OUTPUT_DIR = Path(__file__).resolve().parent / "public" / "images"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# ★ 안전장치: 처음엔 5로 두고 테스트한 뒤, 마음에 들면 None으로 바꿔 639장 전체 실행하세요!
TEST_LIMIT = None
SLEEP_SECONDS = 1.0  # API 속도 제한(Rate Limit) 방지용 대기 시간


def build_prompt(recipe: dict) -> str:
    """레시피 객체에서 제목, 카테고리, 주요 재료를 뽑아 일관된 프롬프트를 생성합니다."""
    title = recipe.get("shortTitle") or recipe.get("title", "Korean dish")
    category = recipe.get("category", "Korean food")

    # 주요 재료 최대 4개만 추출해 요리 정확도 향상
    ingredients = recipe.get("ingredients", [])
    top_ing = ", ".join(
        item.get("name", "") for item in ingredients[:4] if item.get("name")
    )
    ing_text = f" featuring {top_ing}" if top_ing else ""

    return (
        f"Overhead food photography of {title} ({category} dish){ing_text}. "
        f"Served neatly in authentic tableware on a clean minimalist wooden table, "
        f"warm natural studio lighting, appetizing, realistic textures, "
        f"high quality. STRICTLY NO text, NO letters, NO logos, NO people, NO hands."
    )


def main():
    with open(RECIPES_JSON_PATH, "r", encoding="utf-8") as f:
        recipes = json.load(f)

    total = len(recipes)
    target_recipes = recipes[:TEST_LIMIT] if TEST_LIMIT else recipes
    print(f"총 {total}개 중 {len(target_recipes)}개 레시피 처리를 시작합니다...")

    generated_count = 0
    skipped_count = 0
    failed_ids = []

    for idx, recipe in enumerate(target_recipes, start=1):
        recipe_id = str(recipe.get("id", f"recipe_{idx}"))
        output_path = OUTPUT_DIR / f"{recipe_id}.png"

        # 이미 만들어진 이미지가 있으면 건너뛰기 (중단 후 재실행 시 비용 절약)
        if output_path.exists():
            print(f"[{idx}/{len(target_recipes)}] 건너뜀 (이미 존재): {recipe_id}.png")
            skipped_count += 1
            continue

        prompt = build_prompt(recipe)
        print(f"[{idx}/{len(target_recipes)}] 생성 중: {recipe.get('title')} ({recipe_id})")

        try:
            # Gemini 이미지 생성 모델 호출 (1:1 정사각형 썸네일)
            response = client.models.generate_content(
                model="gemini-3.1-flash-image",
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_modalities=["IMAGE"],
                    image_config=types.ImageConfig(aspect_ratio="1:1"),
                ),
            )

            img_bytes = None
            for part in response.candidates[0].content.parts:
                if part.inline_data and part.inline_data.data:
                    img_bytes = part.inline_data.data
                    break

            if not img_bytes:
                raise RuntimeError("응답에 이미지 데이터가 포함되어 있지 않습니다.")

            img = Image.open(BytesIO(img_bytes))
            img.save(output_path)
            generated_count += 1

        except Exception as e:
            print(f"  -> 실패 ({recipe_id}): {e}")
            failed_ids.append(recipe_id)

        time.sleep(SLEEP_SECONDS)

    print("\n=== 작업 완료 ===")
    print(f"새로 생성됨: {generated_count}장 | 건너뜀: {skipped_count}장 | 실패: {len(failed_ids)}건")
    if failed_ids:
        print(f"실패한 ID 목록: {failed_ids}")


if __name__ == "__main__":
    main()
