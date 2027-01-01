from PIL import Image
import os
src = Image.open('apple-touch-icon.png').convert('RGBA')
os.makedirs('app-android/app/src/main/res/drawable-nodpi', exist_ok=True)
src.resize((512, 512), Image.LANCZOS).save('app-android/app/src/main/res/drawable-nodpi/logo.png', optimize=True)
print('ok logo')
