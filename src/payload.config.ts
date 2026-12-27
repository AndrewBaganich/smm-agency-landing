import { postgresAdapter } from '@payloadcms/db-postgres'
import sharp from 'sharp'
import path from 'path'
import { buildConfig, PayloadRequest } from 'payload'
import { fileURLToPath } from 'url'

import { Categories } from './collections/Categories'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Users } from './collections/Users'
import { isStaff } from './access/authenticated'
import { Footer } from './Footer/config'
import { Header } from './Header/config'
import { plugins } from './plugins'
import { adminDefaults } from './crm/adminDefaults'
import { defaultLexical } from '@/fields/defaultLexical'
import { getServerSideURL } from './utilities/getURL'
import { Services } from './collections/Services'
import { Projects } from './collections/Projects'
import { Team } from './collections/Team'
import { Inquiries } from './collections/Inquiries'
import { Clients } from './collections/Clients'
import { Payments } from './collections/Payments'
import { Messages } from './collections/Messages'
import { PushSubscriptions } from './collections/PushSubscriptions'
import { References } from './collections/References'
import { Shoots } from './collections/Shoots'
import { Tasks } from './collections/Tasks'
import { Expenses } from './collections/Expenses'
import { Reminders } from './collections/Reminders'
import { appEndpoints } from './specialists/endpoints'
import { telegramEndpoints } from './telegram/endpoints'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    importMap: {
      baseDir: path.resolve(dirname),
    },
    user: Users.slug,
    components: { beforeDashboard: ['@/crm/Overview#Overview'] },
    livePreview: {
      breakpoints: [
        {
          label: 'Mobile',
          name: 'mobile',
          width: 375,
          height: 667,
        },
        {
          label: 'Tablet',
          name: 'tablet',
          width: 768,
          height: 1024,
        },
        {
          label: 'Desktop',
          name: 'desktop',
          width: 1440,
          height: 900,
        },
      ],
    },
  },
  // This config helps us configure global or default features that the other editors can inherit
  editor: defaultLexical,
  db: postgresAdapter({
    // The database changes only through src/migrations, so `npm run dev` cannot alter a live one
    push: false,
    pool: {
      connectionString: process.env.DATABASE_URL || '',
    },
  }),
  collections: [
    Inquiries,
    Clients,
    Tasks,
    Shoots,
    References,
    Messages,
    Payments,
    Expenses,
    Reminders,
    PushSubscriptions,
    Pages,
    Posts,
    Media,
    Categories,
    Users,
    Services,
    Projects,
    Team,
  ],
  endpoints: [...telegramEndpoints, ...appEndpoints],
  cors: [getServerSideURL()].filter(Boolean),
  globals: [Header, Footer],
  // Nothing uses it, so it is closed
  graphQL: { disable: true },
  plugins: [...plugins, adminDefaults],
  secret: process.env.PAYLOAD_SECRET,
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  jobs: {
    access: {
      run: ({ req }: { req: PayloadRequest }): boolean => {
        // Allow logged in users to execute this endpoint (default)
        if (isStaff(req.user)) return true

        const secret = process.env.CRON_SECRET
        if (!secret) return false

        // If there is no logged in user, then check
        // for the Vercel Cron secret to be present as an
        // Authorization header:
        const authHeader = req.headers.get('authorization')
        return authHeader === `Bearer ${secret}`
      },
    },
    tasks: [],
  },
})
