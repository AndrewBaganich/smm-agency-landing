import * as migration_20261227_102459_initial from './20261227_102459_initial'
import * as migration_20261227_102628_inquiries_and_roles from './20261227_102628_inquiries_and_roles'
import * as migration_20261227_120038_clients_and_payments from './20261227_120038_clients_and_payments'
import * as migration_20261227_134656_crm from './20261227_134656_crm'
import * as migration_20261227_152634_packages from './20261227_152634_packages'

export const migrations = [
  {
    up: migration_20261227_102459_initial.up,
    down: migration_20261227_102459_initial.down,
    name: '20261227_102459_initial',
  },
  {
    up: migration_20261227_102628_inquiries_and_roles.up,
    down: migration_20261227_102628_inquiries_and_roles.down,
    name: '20261227_102628_inquiries_and_roles',
  },
  {
    up: migration_20261227_120038_clients_and_payments.up,
    down: migration_20261227_120038_clients_and_payments.down,
    name: '20261227_120038_clients_and_payments',
  },
  {
    up: migration_20261227_134656_crm.up,
    down: migration_20261227_134656_crm.down,
    name: '20261227_134656_crm',
  },
  {
    up: migration_20261227_152634_packages.up,
    down: migration_20261227_152634_packages.down,
    name: '20261227_152634_packages',
  },
]
