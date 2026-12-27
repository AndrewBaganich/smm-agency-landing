import * as migration_20261227_102459_initial from './20261227_102459_initial';
import * as migration_20261227_102628_inquiries_and_roles from './20261227_102628_inquiries_and_roles';

export const migrations = [
  {
    up: migration_20261227_102459_initial.up,
    down: migration_20261227_102459_initial.down,
    name: '20261227_102459_initial',
  },
  {
    up: migration_20261227_102628_inquiries_and_roles.up,
    down: migration_20261227_102628_inquiries_and_roles.down,
    name: '20261227_102628_inquiries_and_roles'
  },
];
