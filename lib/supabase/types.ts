export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      attachments: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          path: string;
          request_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          kind?: string;
          path: string;
          request_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          path?: string;
          request_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attachments_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "change_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      change_log: {
        Row: {
          cost_impact: number | null;
          created_at: string;
          id: string;
          project_id: string;
          request_id: string;
          summary: string;
          timeline_impact_days: number;
        };
        Insert: {
          cost_impact?: number | null;
          created_at?: string;
          id?: string;
          project_id: string;
          request_id: string;
          summary: string;
          timeline_impact_days?: number;
        };
        Update: {
          cost_impact?: number | null;
          created_at?: string;
          id?: string;
          project_id?: string;
          request_id?: string;
          summary?: string;
          timeline_impact_days?: number;
        };
        Relationships: [
          {
            foreignKeyName: "change_log_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "change_log_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "change_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      change_requests: {
        Row: {
          ai_questions: Json;
          ai_summary: string | null;
          ai_what: string | null;
          ai_why: string | null;
          client_answers: Json;
          cost_impact: number | null;
          created_at: string;
          created_by: string;
          decided_at: string | null;
          decided_by: string | null;
          decision: Database["public"]["Enums"]["decision_type"] | null;
          decision_reason: string | null;
          estimated_days: number | null;
          id: string;
          original_text: string | null;
          project_id: string;
          status: Database["public"]["Enums"]["request_status"];
          timeline_impact_days: number | null;
          title: string | null;
          transcript: string | null;
          updated_at: string;
          voice_path: string | null;
        };
        Insert: {
          ai_questions?: Json;
          ai_summary?: string | null;
          ai_what?: string | null;
          ai_why?: string | null;
          client_answers?: Json;
          cost_impact?: number | null;
          created_at?: string;
          created_by: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision?: Database["public"]["Enums"]["decision_type"] | null;
          decision_reason?: string | null;
          estimated_days?: number | null;
          id?: string;
          original_text?: string | null;
          project_id: string;
          status?: Database["public"]["Enums"]["request_status"];
          timeline_impact_days?: number | null;
          title?: string | null;
          transcript?: string | null;
          updated_at?: string;
          voice_path?: string | null;
        };
        Update: {
          ai_questions?: Json;
          ai_summary?: string | null;
          ai_what?: string | null;
          ai_why?: string | null;
          client_answers?: Json;
          cost_impact?: number | null;
          created_at?: string;
          created_by?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision?: Database["public"]["Enums"]["decision_type"] | null;
          decision_reason?: string | null;
          estimated_days?: number | null;
          id?: string;
          original_text?: string | null;
          project_id?: string;
          status?: Database["public"]["Enums"]["request_status"];
          timeline_impact_days?: number | null;
          title?: string | null;
          transcript?: string | null;
          updated_at?: string;
          voice_path?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "change_requests_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "change_requests_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "change_requests_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      comments: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          request_id: string;
        };
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
          request_id: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          request_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "comments_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "change_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      meeting_requests: {
        Row: {
          cancel_reason: string | null;
          cancelled_by: string | null;
          change_request_id: string | null;
          client_note: string | null;
          confirmed_slot_id: string | null;
          created_at: string;
          created_by: string;
          id: string;
          meeting_link: string | null;
          outcome_notes: string | null;
          project_id: string;
          respond_by: string | null;
          status: Database["public"]["Enums"]["meeting_status"];
          time_preference: string;
          topic: string;
          updated_at: string;
          urgent: boolean;
        };
        Insert: {
          cancel_reason?: string | null;
          cancelled_by?: string | null;
          change_request_id?: string | null;
          client_note?: string | null;
          confirmed_slot_id?: string | null;
          created_at?: string;
          created_by: string;
          id?: string;
          meeting_link?: string | null;
          outcome_notes?: string | null;
          project_id: string;
          respond_by?: string | null;
          status?: Database["public"]["Enums"]["meeting_status"];
          time_preference?: string;
          topic: string;
          updated_at?: string;
          urgent?: boolean;
        };
        Update: {
          cancel_reason?: string | null;
          cancelled_by?: string | null;
          change_request_id?: string | null;
          client_note?: string | null;
          confirmed_slot_id?: string | null;
          created_at?: string;
          created_by?: string;
          id?: string;
          meeting_link?: string | null;
          outcome_notes?: string | null;
          project_id?: string;
          respond_by?: string | null;
          status?: Database["public"]["Enums"]["meeting_status"];
          time_preference?: string;
          topic?: string;
          updated_at?: string;
          urgent?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "meeting_requests_cancelled_by_fkey";
            columns: ["cancelled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_requests_change_request_id_fkey";
            columns: ["change_request_id"];
            isOneToOne: false;
            referencedRelation: "change_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_requests_confirmed_slot_id_fkey";
            columns: ["confirmed_slot_id"];
            isOneToOne: false;
            referencedRelation: "meeting_slots";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_requests_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meeting_requests_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      meeting_slots: {
        Row: {
          created_at: string;
          duration_minutes: number;
          id: string;
          meeting_id: string;
          start_at: string;
        };
        Insert: {
          created_at?: string;
          duration_minutes?: number;
          id?: string;
          meeting_id: string;
          start_at: string;
        };
        Update: {
          created_at?: string;
          duration_minutes?: number;
          id?: string;
          meeting_id?: string;
          start_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "meeting_slots_meeting_id_fkey";
            columns: ["meeting_id"];
            isOneToOne: false;
            referencedRelation: "meeting_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      milestones: {
        Row: {
          created_at: string;
          details: string | null;
          due_date: string | null;
          id: string;
          project_id: string;
          sort_order: number;
          status: Database["public"]["Enums"]["milestone_status"];
          title: string;
        };
        Insert: {
          created_at?: string;
          details?: string | null;
          due_date?: string | null;
          id?: string;
          project_id: string;
          sort_order?: number;
          status?: Database["public"]["Enums"]["milestone_status"];
          title: string;
        };
        Update: {
          created_at?: string;
          details?: string | null;
          due_date?: string | null;
          id?: string;
          project_id?: string;
          sort_order?: number;
          status?: Database["public"]["Enums"]["milestone_status"];
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "milestones_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          full_name: string | null;
          id: string;
          role: Database["public"]["Enums"]["user_role"];
        };
        Insert: {
          created_at?: string;
          full_name?: string | null;
          id: string;
          role?: Database["public"]["Enums"]["user_role"];
        };
        Update: {
          created_at?: string;
          full_name?: string | null;
          id?: string;
          role?: Database["public"]["Enums"]["user_role"];
        };
        Relationships: [];
      };
      projects: {
        Row: {
          client_id: string;
          created_at: string;
          description: string | null;
          id: string;
          name: string;
          start_date: string | null;
          target_date: string | null;
        };
        Insert: {
          client_id: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name: string;
          start_date?: string | null;
          target_date?: string | null;
        };
        Update: {
          client_id?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string;
          start_date?: string | null;
          target_date?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "projects_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      team_notes: {
        Row: {
          feasibility_draft: Json | null;
          id: string;
          internal_note: string | null;
          request_id: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          feasibility_draft?: Json | null;
          id?: string;
          internal_note?: string | null;
          request_id: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          feasibility_draft?: Json | null;
          id?: string;
          internal_note?: string | null;
          request_id?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "team_notes_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: true;
            referencedRelation: "change_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "team_notes_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      can_access_meeting: {
        Args: { mid: string };
        Returns: boolean;
      };
      can_access_project: {
        Args: { pid: string };
        Returns: boolean;
      };
      can_access_request: {
        Args: { rid: string };
        Returns: boolean;
      };
      client_meeting_action: {
        Args: { p_action: string; p_meeting: string; p_note: string };
        Returns: undefined;
      };
      client_pick_meeting_slot: {
        Args: { p_meeting: string; p_slot: string };
        Returns: undefined;
      };
      client_respond: {
        Args: { p_action: string; p_request: string };
        Returns: undefined;
      };
      is_project_client: {
        Args: { pid: string };
        Returns: boolean;
      };
      is_team: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: {
      decision_type:
        | "approved"
        | "approved_with_changes"
        | "later_phase"
        | "not_feasible";
      meeting_status:
        | "requested"
        | "times_offered"
        | "confirmed"
        | "done"
        | "cancelled";
      milestone_status: "todo" | "in_progress" | "done";
      request_status:
        | "draft"
        | "submitted"
        | "in_review"
        | "decided"
        | "accepted"
        | "withdrawn";
      user_role: "client" | "team";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];
export type Enums<T extends keyof Database["public"]["Enums"]> =
  Database["public"]["Enums"][T];

