export type AppRoute =
  | { page: 'signin' }
  | { page: 'overview' }
  | { page: 'seo' }
  | { page: 'seo-detail'; websiteId: string }
  | { page: 'competitors' }
  | { page: 'campaigns' }
  | { page: 'campaign-detail'; campaignId: string }
  | { page: 'crm' }
  | { page: 'lead-detail'; leadId: string }
  | { page: 'reports' }
  | { page: 'team' }
  | { page: 'settings' };
