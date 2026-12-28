import { company } from '../lib/company';

export const GET = () =>
  new Response(
    [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `N:;${company.name};;;`,
      `FN:${company.name}`,
      `ORG:${company.name}`,
      `TEL;TYPE=WORK:${company.phone}`,
      `EMAIL;TYPE=WORK:${company.email}`,
      `ADR;TYPE=WORK:;;Καλαποθάκη 14;Θεσσαλονίκη;;${company.postcode};Ελλάδα`,
      `URL:${company.site}`,
      'END:VCARD',
      '',
    ].join('\r\n'),
  );
