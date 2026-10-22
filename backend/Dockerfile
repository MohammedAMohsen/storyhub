# إصدار ثابت يطابق بيئتك الافتراضية، والنسخة المصغّرة.
FROM python:3.14-slim

# لا تنشئ ملفات Python المؤقتة داخل الحاوية.
ENV PYTHONDONTWRITEBYTECODE=1

# اطبع المخرجات فوراً، حتى تظهر مباشرة في docker logs.
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# ملف المكتبات أولاً، للاستفادة من ذاكرة البناء المؤقتة.
COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

# باقي الكود، ما عدا ما في .dockerignore.
COPY . .

# تشغيل Django عبر gunicorn:
#   config.wsgi:application   باب الدخول إلى المشروع، أي المتغيّر application في config/wsgi.py
#   --bind 0.0.0.0:8000       استقبل الاتصالات من خارج الحاوية على المنفذ 8000
#   --workers 3               ثلاث نسخ من Django تخدم الطلبات في الوقت نفسه
#   --timeout 60              أوقف أي طلب يتجاوز ستين ثانية
#   --access-logfile -        سجل الطلبات إلى الشاشة، فيظهر في docker logs
#   --error-logfile -         سجل الأخطاء إلى الشاشة أيضاً
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3", "--timeout", "60", "--access-logfile", "-", "--error-logfile", "-"]
