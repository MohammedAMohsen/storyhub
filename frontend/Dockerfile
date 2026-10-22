# ===== المرحلة الأولى: بناء تطبيق React =====
FROM node:22-alpine AS builder

WORKDIR /app

# ملفات المكتبات أولاً، للاستفادة من ذاكرة البناء المؤقتة.
COPY package*.json ./
RUN npm ci

COPY . .

# رقم عميل Google يُضمَّن في ملفات الموقع أثناء البناء.
# اختياري: إذا لم يُمرَّر، يعمل الموقع ويختفي فقط زر الدخول بحساب Google.
ARG VITE_GOOGLE_CLIENT_ID=""
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID

# لا نعطي VITE_API_URL أي قيمة، فتطلب الواجهة الخلفية من العنوان نفسه،
# كما على الخادم الحقيقي. وNginx هو من يمرّر الطلب إلى Django.
RUN npm run build


# ===== المرحلة الثانية: Nginx يقدّم الموقع ويمرّر الطلبات إلى Django =====
FROM nginx:1.29-alpine

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
