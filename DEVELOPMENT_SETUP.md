# GyanSetu Development Setup

## Requirements
- Node.js 22+
- PostgreSQL
- Android Studio and an emulator or physical device
- Prisma-capable server environment

## Environment
Configure the server using `server/.env` based on `server/.env.example` if present. Required database and JWT values must come from the existing environment.

Configure the admin panel with:
```text
VITE_API_BASE_URL=http://127.0.0.1:5000
```

## Seed initial data
After configuring the server database, seed the initial university, college, and academic catalogue:
```powershell
cd D:\GyanSetu\server
npm run db:seed
```
The signup college list is loaded from active database records, including R. H. Sapat College.

## Start
```powershell
cd D:\GyanSetu\server
npm install
npm run dev

cd D:\GyanSetu\admin-panel
npm install
npm run dev

cd D:\GyanSetu
npx react-native start
npx react-native run-android
```

## Android networking
- Emulator: `http://10.0.2.2:5000`
- Windows-to-device: use the development computer LAN IPv4 address
- Allow inbound port `5000` in the Windows firewall
