// Hand-written foundation types. Regenerate with `supabase gen types typescript`
// once a Supabase project is linked; this file will be replaced by that output.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Tst = string;
type Uuid = string;

// A permissive but typed table shape. Insert/Update accept partial rows.
type Table<R> = {
  Row: R;
  Insert: Partial<R>;
  Update: Partial<R>;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      organizations: Table<{
        id: Uuid; name: string; slug: string; logo_url: string | null; email: string | null;
        phone: string | null; address: string | null; created_at: Tst; updated_at: Tst;
      }>;
      organization_settings: Table<{
        organization_id: Uuid; currency: string; timezone: string; date_format: string;
        invoice_prefix: string; proposal_prefix: string; brand_color: string;
        default_tax_rate: number; fiscal_year_start_month: number; created_at: Tst; updated_at: Tst;
      }>;
      profiles: Table<{
        id: Uuid; full_name: string; email: string | null; avatar_url: string | null;
        phone: string | null; job_title: string | null; is_portal_user: boolean;
        created_at: Tst; updated_at: Tst;
      }>;
      departments: Table<{
        id: Uuid; organization_id: Uuid; name: string; description: string | null;
        head_member_id: Uuid | null; created_at: Tst; updated_at: Tst; archived_at: Tst | null;
      }>;
      organization_members: Table<{
        id: Uuid; organization_id: Uuid; user_id: Uuid; role: string; department_id: Uuid | null;
        status: string; invited_by: Uuid | null; invited_at: Tst | null; joined_at: Tst | null;
        created_at: Tst; updated_at: Tst;
      }>;
      permissions: Table<{ key: string; module: string; action: string; label: string; description: string | null; sort_order: number }>;
      role_permissions: Table<{ role: string; permission_key: string }>;
      member_permissions: Table<{
        organization_id: Uuid; member_id: Uuid; permission_key: string; effect: string;
        created_by: Uuid | null; created_at: Tst;
      }>;
      document_sequences: Table<{ organization_id: Uuid; doc_type: string; year: number; last_number: number }>;
      leads: Table<{
        id: Uuid; organization_id: Uuid; lead_number: string | null; first_name: string;
        last_name: string | null; company_name: string | null; email: string | null; phone: string | null;
        source_id: Uuid | null; source: string; status: string; rating: string;
        estimated_value: number; currency: string; owner_member_id: Uuid | null; notes: string | null;
        lost_reason: string | null; converted_at: Tst | null; converted_by: Uuid | null;
        converted_client_id: Uuid | null; created_by: Uuid | null; created_at: Tst; updated_at: Tst;
        archived_at: Tst | null;
      }>;
      lead_activities: Table<{
        id: Uuid; organization_id: Uuid; lead_id: Uuid; type: string; summary: string;
        details: string | null; occurred_at: Tst; created_by: Uuid | null; created_at: Tst;
      }>;
      lead_sources: Table<{ id: Uuid; organization_id: Uuid; name: string; channel: string; is_active: boolean; created_at: Tst; updated_at: Tst }>;
      proposals: Table<{
        id: Uuid; organization_id: Uuid; proposal_number: string | null; title: string;
        lead_id: Uuid | null; client_id: Uuid | null; status: string; issue_date: string;
        valid_until: string | null; sent_at: Tst | null; accepted_at: Tst | null; rejected_at: Tst | null;
        cancelled_at: Tst | null; subtotal: number; discount_amount: number; tax_rate: number;
        tax_amount: number; total: number; currency: string; notes: string | null; terms: string | null;
        created_by: Uuid | null; created_at: Tst; updated_at: Tst; archived_at: Tst | null;
      }>;
      proposal_items: Table<{
        id: Uuid; organization_id: Uuid; proposal_id: Uuid; service_id: Uuid | null;
        description: string; quantity: number; unit_price: number; amount: number; position: number;
      }>;
      meetings: Table<{
        id: Uuid; organization_id: Uuid; title: string; description: string | null; location: string | null;
        meeting_url: string | null; starts_at: Tst; ends_at: Tst; status: string; outcome: string | null;
        lead_id: Uuid | null; client_id: Uuid | null; project_id: Uuid | null;
        created_by: Uuid | null; created_at: Tst; updated_at: Tst;
      }>;
      clients: Table<{
        id: Uuid; organization_id: Uuid; client_number: string | null; name: string; industry: string | null;
        website: string | null; email: string | null; phone: string | null; address: string | null;
        status: string; account_manager_member_id: Uuid | null; source_lead_id: Uuid | null;
        converted_at: Tst | null; converted_by: Uuid | null; onboarding_date: string | null;
        tags: string[]; internal_notes: string | null; created_by: Uuid | null;
        created_at: Tst; updated_at: Tst; archived_at: Tst | null;
      }>;
      client_contacts: Table<{
        id: Uuid; organization_id: Uuid; client_id: Uuid; first_name: string; last_name: string | null;
        email: string | null; phone: string | null; job_title: string | null; is_primary: boolean;
        created_by: Uuid | null; created_at: Tst; updated_at: Tst; archived_at: Tst | null;
      }>;
      client_users: Table<{
        id: Uuid; organization_id: Uuid; client_id: Uuid; user_id: Uuid; contact_id: Uuid | null;
        status: string; invited_by: Uuid | null; invited_at: Tst | null; created_at: Tst; updated_at: Tst;
      }>;
      client_agreements: Table<{
        id: Uuid; organization_id: Uuid; client_id: Uuid; agreement_number: string | null; title: string;
        status: string; value: number; currency: string; starts_on: string | null; ends_on: string | null;
        signed_at: Tst | null; document_id: Uuid | null; notes: string | null; created_by: Uuid | null;
        created_at: Tst; updated_at: Tst; archived_at: Tst | null;
      }>;
      client_feedback: Table<{
        id: Uuid; organization_id: Uuid; client_id: Uuid; project_id: Uuid | null; rating: number;
        category: string; content: string; visibility: string; submitted_by_member_id: Uuid | null;
        submitted_by_client_user_id: Uuid | null; created_at: Tst; updated_at: Tst;
      }>;
      projects: Table<{
        id: Uuid; organization_id: Uuid; project_number: string | null; name: string; client_id: Uuid;
        description: string | null; status: string; priority: string; start_date: string | null;
        due_date: string | null; completed_at: Tst | null; budget: number; currency: string;
        progress: number; manager_member_id: Uuid | null; created_by: Uuid | null;
        created_at: Tst; updated_at: Tst; archived_at: Tst | null;
      }>;
      project_members: Table<{
        id: Uuid; organization_id: Uuid; project_id: Uuid; member_id: Uuid; project_role: string; created_at: Tst;
      }>;
      milestones: Table<{
        id: Uuid; organization_id: Uuid; project_id: Uuid; title: string; description: string | null;
        due_date: string | null; status: string; completed_at: Tst | null; position: number;
        created_by: Uuid | null; created_at: Tst; updated_at: Tst;
      }>;
      tasks: Table<{
        id: Uuid; organization_id: Uuid; project_id: Uuid | null; milestone_id: Uuid | null;
        client_id: Uuid | null; title: string; description: string | null; status: string; priority: string;
        start_date: string | null; due_date: string | null; estimated_hours: number; logged_hours: number;
        assignee_member_id: Uuid | null; completed_at: Tst | null; position: number; created_by: Uuid | null;
        created_at: Tst; updated_at: Tst; archived_at: Tst | null;
      }>;
      task_comments: Table<{
        id: Uuid; organization_id: Uuid; task_id: Uuid; author_member_id: Uuid; body: string;
        created_at: Tst; updated_at: Tst; deleted_at: Tst | null;
      }>;
      documents: Table<{
        id: Uuid; organization_id: Uuid; client_id: Uuid | null; project_id: Uuid | null; name: string;
        description: string | null; storage_bucket: string; storage_path: string; mime_type: string | null;
        size_bytes: number | null; category: string; visibility: string; current_version: number;
        uploaded_by_member: Uuid | null; created_by: Uuid | null; created_at: Tst; updated_at: Tst;
        archived_at: Tst | null;
      }>;
      services: Table<{
        id: Uuid; organization_id: Uuid; name: string; category: string | null; description: string | null;
        billing_type: string; unit_price: number; currency: string; is_active: boolean;
        created_at: Tst; updated_at: Tst; archived_at: Tst | null;
      }>;
      service_packages: Table<{
        id: Uuid; organization_id: Uuid; name: string; description: string | null; price: number;
        currency: string; billing_type: string; is_active: boolean; created_at: Tst; updated_at: Tst;
        archived_at: Tst | null;
      }>;
      service_package_items: Table<{
        id: Uuid; organization_id: Uuid; package_id: Uuid; service_id: Uuid; quantity: number;
      }>;
      subscriptions: Table<{
        id: Uuid; organization_id: Uuid; client_id: Uuid; package_id: Uuid | null; name: string;
        status: string; billing_cycle: string; price: number; currency: string; starts_on: string;
        ends_on: string | null; next_billing_date: string | null; auto_renew: boolean; notes: string | null;
        created_by: Uuid | null; created_at: Tst; updated_at: Tst; archived_at: Tst | null;
      }>;
      lead_services: Table<{ id: Uuid; organization_id: Uuid; lead_id: Uuid; service_id: Uuid; notes: string | null; created_by: Uuid | null; created_at: Tst }>;
      expense_categories: Table<{ id: Uuid; organization_id: Uuid; name: string; code: string | null; is_active: boolean; created_at: Tst; updated_at: Tst }>;
      invoices: Table<{
        id: Uuid; organization_id: Uuid; invoice_number: string | null; client_id: Uuid; project_id: Uuid | null;
        subscription_id: Uuid | null; status: string; issue_date: string; due_date: string; currency: string;
        subtotal: number; discount_amount: number; tax_rate: number; tax_amount: number; total: number;
        amount_paid: number; balance_due: number; notes: string | null; terms: string | null;
        sent_at: Tst | null; viewed_at: Tst | null; paid_at: Tst | null; voided_at: Tst | null;
        void_reason: string | null; created_by: Uuid | null; created_at: Tst; updated_at: Tst;
        archived_at: Tst | null;
      }>;
      invoice_items: Table<{
        id: Uuid; organization_id: Uuid; invoice_id: Uuid; service_id: Uuid | null; description: string;
        quantity: number; unit_price: number; amount: number; position: number;
      }>;
      payments: Table<{
        id: Uuid; organization_id: Uuid; payment_number: string | null; invoice_id: Uuid; client_id: Uuid;
        amount: number; currency: string; method: string; reference: string | null; paid_at: Tst;
        notes: string | null; recorded_by: Uuid | null; created_at: Tst; updated_at: Tst;
        voided_at: Tst | null; void_reason: string | null;
      }>;
      expenses: Table<{
        id: Uuid; organization_id: Uuid; expense_number: string | null; category_id: Uuid | null;
        client_id: Uuid | null; project_id: Uuid | null; description: string; amount: number;
        tax_amount: number; currency: string; expense_date: string; receipt_storage_path: string | null;
        status: string; submitted_by_member: Uuid; approved_by: Uuid | null; approved_at: Tst | null;
        rejection_reason: string | null; created_at: Tst; updated_at: Tst; archived_at: Tst | null;
      }>;
      transactions: Table<{
        id: Uuid; organization_id: Uuid; transaction_date: string; type: string; category: string;
        amount: number; currency: string; client_id: Uuid | null; invoice_id: Uuid | null;
        payment_id: Uuid | null; expense_id: Uuid | null; project_id: Uuid | null; description: string | null;
        created_by: Uuid | null; created_at: Tst;
      }>;
      campaigns: Table<{
        id: Uuid; organization_id: Uuid; client_id: Uuid | null; name: string; channel: string;
        objective: string | null; status: string; starts_on: string | null; ends_on: string | null;
        budget: number; spend: number; currency: string; owner_member_id: Uuid | null;
        created_by: Uuid | null; created_at: Tst; updated_at: Tst; archived_at: Tst | null;
      }>;
      social_accounts: Table<{
        id: Uuid; organization_id: Uuid; client_id: Uuid | null; platform: string; handle: string;
        account_name: string | null; status: string; connected_by: Uuid | null; created_at: Tst;
        updated_at: Tst; archived_at: Tst | null;
      }>;
      social_posts: Table<{
        id: Uuid; organization_id: Uuid; social_account_id: Uuid; campaign_id: Uuid | null; content: string;
        media_url: string | null; post_url: string | null; post_type: string; status: string;
        scheduled_at: Tst | null; published_at: Tst | null; created_by: Uuid | null; created_at: Tst;
        updated_at: Tst;
      }>;
      seo_reports: Table<{
        id: Uuid; organization_id: Uuid; client_id: Uuid | null; campaign_id: Uuid | null; title: string;
        period_start: string; period_end: string; domain: string | null; keywords_tracked: number;
        avg_position: number | null; organic_traffic: number; backlinks: number; notes: string | null;
        report_data: Json; created_by: Uuid | null; created_at: Tst; updated_at: Tst;
      }>;
      notifications: Table<{
        id: Uuid; organization_id: Uuid; user_id: Uuid; type: string; title: string; body: string | null;
        link: string | null; module: string | null; entity_type: string | null; entity_id: Uuid | null;
        read_at: Tst | null; created_at: Tst;
      }>;
      audit_logs: Table<{
        id: Uuid; organization_id: Uuid; actor_user_id: Uuid | null; actor_member_id: Uuid | null;
        actor_role: string | null; module: string; action: string; entity_type: string | null;
        entity_id: Uuid | null; summary: string; changes: Json | null; created_at: Tst;
      }>;
      support_requests: Table<{
        id: Uuid; organization_id: Uuid; client_id: Uuid; request_number: string | null; subject: string;
        description: string; category: string; priority: string; status: string;
        created_by_client_user: Uuid | null; created_by_member: Uuid | null; assigned_to_member: Uuid | null;
        created_at: Tst; updated_at: Tst; resolved_at: Tst | null;
      }>;
      employee_details: Table<{
        member_id: Uuid; organization_id: Uuid; employee_code: string | null; employment_type: string;
        hired_on: string | null; date_of_birth: string | null; address: string | null;
        emergency_contact_name: string | null; emergency_contact_phone: string | null; skills: string[];
        weekly_capacity_hours: number; notes: string | null; created_at: Tst; updated_at: Tst;
      }>;
    };
    Views: Record<string, never>;
    Functions: {
      accept_invitation: {
        Args: Record<string, never>;
        Returns: void;
      };
      convert_lead_to_client: {
        Args: { p_lead_id: Uuid; p_client_data?: Json; p_contact_data?: Json | null };
        Returns: Uuid;
      };
      onboard_client: {
        Args: { p_client_id: Uuid; p_package_id?: Uuid | null; p_start_date?: string | null };
        Returns: Json;
      };
      generate_invoice: {
        Args: { p_client_id: Uuid; p_items: Json; p_options?: Json };
        Returns: Uuid;
      };
      record_payment: {
        Args: {
          p_invoice_id: Uuid; p_amount: number; p_method?: string; p_reference?: string | null;
          p_paid_at?: Tst; p_notes?: string | null;
        };
        Returns: Uuid;
      };
      create_notification: {
        Args: {
          p_org: Uuid; p_user: Uuid; p_title: string; p_body?: string | null; p_type?: string;
          p_link?: string | null; p_module?: string | null; p_entity_type?: string | null;
          p_entity_id?: Uuid | null;
        };
        Returns: Uuid;
      };
      mark_notifications_read: {
        Args: { p_notification_id?: Uuid | null; p_all?: boolean };
        Returns: number;
      };
      update_project_status: {
        Args: { p_project_id: Uuid; p_status: string; p_progress?: number | null };
        Returns: void;
      };
    };
    Enums: Record<string, never>;
  };
}
