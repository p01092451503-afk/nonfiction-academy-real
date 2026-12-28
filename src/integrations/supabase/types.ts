export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      announcement_i18n: {
        Row: {
          announcement_id: string
          content: string
          created_at: string
          id: string
          language_code: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          content: string
          created_at?: string
          id?: string
          language_code: string
          title: string
          updated_at?: string
        }
        Update: {
          announcement_id?: string
          content?: string
          created_at?: string
          id?: string
          language_code?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_i18n_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          author_id: string
          category: string
          content: string
          created_at: string
          id: string
          is_pinned: boolean
          is_published: boolean
          target_branch_ids: string[] | null
          target_countries: string[] | null
          target_course_ids: string[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          category?: string
          content: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          is_published?: boolean
          target_branch_ids?: string[] | null
          target_countries?: string[] | null
          target_course_ids?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          category?: string
          content?: string
          created_at?: string
          id?: string
          is_pinned?: boolean
          is_published?: boolean
          target_branch_ids?: string[] | null
          target_countries?: string[] | null
          target_course_ids?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      assessment_answers: {
        Row: {
          attempt_id: string
          created_at: string
          feedback: string | null
          graded_at: string | null
          graded_by: string | null
          id: string
          is_correct: boolean | null
          points_earned: number | null
          question_id: string
          user_answer: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_id: string
          created_at?: string
          feedback?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          is_correct?: boolean | null
          points_earned?: number | null
          question_id: string
          user_answer?: string | null
        }
        Update: {
          attempt_id?: string
          created_at?: string
          feedback?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          is_correct?: boolean | null
          points_earned?: number | null
          question_id?: string
          user_answer?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assessment_answers_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "assessment_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "assessment_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_attempts: {
        Row: {
          assessment_id: string
          completed_at: string | null
          created_at: string
          id: string
          passed: boolean | null
          score: number | null
          started_at: string
          total_points: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          completed_at?: string | null
          created_at?: string
          id?: string
          passed?: boolean | null
          score?: number | null
          started_at?: string
          total_points?: number | null
          user_id: string
        }
        Update: {
          assessment_id?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          passed?: boolean | null
          score?: number | null
          started_at?: string
          total_points?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_attempts_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_i18n: {
        Row: {
          assessment_id: string
          created_at: string
          description: string | null
          id: string
          language_code: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          created_at?: string
          description?: string | null
          id?: string
          language_code: string
          title: string
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          created_at?: string
          description?: string | null
          id?: string
          language_code?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_i18n_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_question_i18n: {
        Row: {
          correct_answer: string | null
          created_at: string
          explanation: string | null
          hint: string | null
          id: string
          language_code: string
          options: Json | null
          question_id: string
          question_text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          correct_answer?: string | null
          created_at?: string
          explanation?: string | null
          hint?: string | null
          id?: string
          language_code: string
          options?: Json | null
          question_id: string
          question_text: string
          updated_at?: string
        }
        Update: {
          correct_answer?: string | null
          created_at?: string
          explanation?: string | null
          hint?: string | null
          id?: string
          language_code?: string
          options?: Json | null
          question_id?: string
          question_text?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_question_i18n_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "assessment_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_questions: {
        Row: {
          assessment_id: string
          correct_answer: string
          created_at: string
          explanation: string | null
          hint: string | null
          id: string
          options: Json | null
          order_index: number
          points: number
          question_text: string
          question_type: Database["public"]["Enums"]["question_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          correct_answer: string
          created_at?: string
          explanation?: string | null
          hint?: string | null
          id?: string
          options?: Json | null
          order_index?: number
          points?: number
          question_text: string
          question_type?: Database["public"]["Enums"]["question_type"]
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          correct_answer?: string
          created_at?: string
          explanation?: string | null
          hint?: string | null
          id?: string
          options?: Json | null
          order_index?: number
          points?: number
          question_text?: string
          question_type?: Database["public"]["Enums"]["question_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_questions_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      assessments: {
        Row: {
          completion_threshold: number
          course_id: string
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_published: boolean
          max_attempts: number
          order_index: number
          passing_score: number
          randomize_questions: boolean
          require_assessment_for_completion: boolean
          time_limit_minutes: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completion_threshold?: number
          course_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_published?: boolean
          max_attempts?: number
          order_index?: number
          passing_score?: number
          randomize_questions?: boolean
          require_assessment_for_completion?: boolean
          time_limit_minutes?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          completion_threshold?: number
          course_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_published?: boolean
          max_attempts?: number
          order_index?: number
          passing_score?: number
          randomize_questions?: boolean
          require_assessment_for_completion?: boolean
          time_limit_minutes?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_submissions: {
        Row: {
          assignment_id: string
          feedback: string | null
          file_urls: string[] | null
          graded_at: string | null
          graded_by: string | null
          id: string
          score: number | null
          status: Database["public"]["Enums"]["submission_status"] | null
          student_id: string
          submission_text: string | null
          submitted_at: string | null
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          feedback?: string | null
          file_urls?: string[] | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          score?: number | null
          status?: Database["public"]["Enums"]["submission_status"] | null
          student_id: string
          submission_text?: string | null
          submitted_at?: string | null
        }
        Update: {
          assignment_id?: string
          feedback?: string | null
          file_urls?: string[] | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          score?: number | null
          status?: Database["public"]["Enums"]["submission_status"] | null
          student_id?: string
          submission_text?: string | null
          submitted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          allow_late_submission: boolean | null
          course_id: string
          created_at: string | null
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          instructions: string | null
          instructions_en: string | null
          max_score: number | null
          status: Database["public"]["Enums"]["assignment_status"] | null
          title: string
          title_en: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          allow_late_submission?: boolean | null
          course_id: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          instructions?: string | null
          instructions_en?: string | null
          max_score?: number | null
          status?: Database["public"]["Enums"]["assignment_status"] | null
          title: string
          title_en?: string | null
          updated_at?: string | null
        }
        Update: {
          allow_late_submission?: boolean | null
          course_id?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          instructions?: string | null
          instructions_en?: string | null
          max_score?: number | null
          status?: Database["public"]["Enums"]["assignment_status"] | null
          title?: string
          title_en?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          attendance_date: string | null
          check_in_time: string | null
          course_id: string
          created_at: string | null
          id: string
          notes: string | null
          status: Database["public"]["Enums"]["attendance_status"] | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attendance_date?: string | null
          check_in_time?: string | null
          course_id: string
          created_at?: string | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["attendance_status"] | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          attendance_date?: string | null
          check_in_time?: string | null
          course_id?: string
          created_at?: string | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["attendance_status"] | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      badges: {
        Row: {
          badge_type: string
          created_at: string | null
          description: string | null
          icon: string
          id: string
          name: string
          requirement_type: string
          requirement_value: number
        }
        ComputedFields: never
        Insert: {
          badge_type: string
          created_at?: string | null
          description?: string | null
          icon: string
          id?: string
          name: string
          requirement_type: string
          requirement_value: number
        }
        Update: {
          badge_type?: string
          created_at?: string | null
          description?: string | null
          icon?: string
          id?: string
          name?: string
          requirement_type?: string
          requirement_value?: number
        }
        Relationships: []
      }
      board_comments: {
        Row: {
          author_id: string
          content: string
          created_at: string
          id: string
          post_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          id?: string
          post_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          id?: string
          post_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "board_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      board_post_i18n: {
        Row: {
          content: string
          created_at: string
          id: string
          language_code: string
          post_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          language_code: string
          post_id: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          language_code?: string
          post_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "board_post_i18n_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "board_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      board_posts: {
        Row: {
          author_id: string
          content: string
          course_id: string | null
          created_at: string
          file_urls: string[] | null
          id: string
          is_pinned: boolean
          is_published: boolean
          target_branch_ids: string[] | null
          target_countries: string[] | null
          target_course_ids: string[] | null
          title: string
          updated_at: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          course_id?: string | null
          created_at?: string
          file_urls?: string[] | null
          id?: string
          is_pinned?: boolean
          is_published?: boolean
          target_branch_ids?: string[] | null
          target_countries?: string[] | null
          target_course_ids?: string[] | null
          title: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          author_id?: string
          content?: string
          course_id?: string | null
          created_at?: string
          file_urls?: string[] | null
          id?: string
          is_pinned?: boolean
          is_published?: boolean
          target_branch_ids?: string[] | null
          target_countries?: string[] | null
          target_course_ids?: string[] | null
          title?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "board_posts_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string | null
          description: string | null
          display_order: number | null
          id: string
          is_active: boolean | null
          name: string
          name_en: string | null
          name_ja: string | null
          name_yue: string | null
          name_zh_cn: string | null
          slug: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          name_en?: string | null
          name_ja?: string | null
          name_yue?: string | null
          name_zh_cn?: string | null
          slug: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          name_en?: string | null
          name_ja?: string | null
          name_yue?: string | null
          name_zh_cn?: string | null
          slug?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      certificate_templates: {
        Row: {
          background_image_url: string | null
          course_id: string | null
          created_at: string
          description_text: string | null
          id: string
          issuer_name: string | null
          title_text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          background_image_url?: string | null
          course_id?: string | null
          created_at?: string
          description_text?: string | null
          id?: string
          issuer_name?: string | null
          title_text?: string
          updated_at?: string
        }
        Update: {
          background_image_url?: string | null
          course_id?: string | null
          created_at?: string
          description_text?: string | null
          id?: string
          issuer_name?: string | null
          title_text?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificate_templates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: true
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      certificates: {
        Row: {
          certificate_number: string
          course_id: string
          created_at: string
          id: string
          issued_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          certificate_number: string
          course_id: string
          created_at?: string
          id?: string
          issued_at?: string
          user_id: string
        }
        Update: {
          certificate_number?: string
          course_id?: string
          created_at?: string
          id?: string
          issued_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_translations: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          source_lang: string | null
          target_lang: string
          translated_text: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          source_lang?: string | null
          target_lang: string
          translated_text: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          source_lang?: string | null
          target_lang?: string
          translated_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_translations_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "course_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      completion_criteria: {
        Row: {
          certificate_enabled: boolean
          course_id: string
          created_at: string
          id: string
          min_assessment_score: number | null
          min_progress_pct: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          certificate_enabled?: boolean
          course_id: string
          created_at?: string
          id?: string
          min_assessment_score?: number | null
          min_progress_pct?: number
          updated_at?: string
        }
        Update: {
          certificate_enabled?: boolean
          course_id?: string
          created_at?: string
          id?: string
          min_assessment_score?: number | null
          min_progress_pct?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "completion_criteria_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: true
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      content_progress: {
        Row: {
          completed: boolean | null
          completed_at: string | null
          content_id: string
          id: string
          last_accessed_at: string | null
          last_position_seconds: number | null
          progress_percentage: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          completed_at?: string | null
          content_id: string
          id?: string
          last_accessed_at?: string | null
          last_position_seconds?: number | null
          progress_percentage?: number | null
          user_id: string
        }
        Update: {
          completed?: boolean | null
          completed_at?: string | null
          content_id?: string
          id?: string
          last_accessed_at?: string | null
          last_position_seconds?: number | null
          progress_percentage?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_progress_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "course_contents"
            referencedColumns: ["id"]
          },
        ]
      }
      course_comments: {
        Row: {
          content: string
          course_id: string
          created_at: string
          id: string
          is_deleted: boolean
          language_code: string | null
          parent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          course_id: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          language_code?: string | null
          parent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          course_id?: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          language_code?: string | null
          parent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_comments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "course_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      course_content_i18n: {
        Row: {
          content_id: string
          created_at: string | null
          description: string | null
          duration_minutes: number | null
          id: string
          language_code: string
          title: string
          updated_at: string | null
          video_provider: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          language_code: string
          title: string
          updated_at?: string | null
          video_provider?: string | null
          video_url?: string | null
        }
        Update: {
          content_id?: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          language_code?: string
          title?: string
          updated_at?: string | null
          video_provider?: string | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_content_i18n_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "course_contents"
            referencedColumns: ["id"]
          },
        ]
      }
      course_contents: {
        Row: {
          content_type: Database["public"]["Enums"]["content_type"] | null
          course_id: string
          created_at: string | null
          description: string | null
          duration_minutes: number | null
          id: string
          is_preview: boolean | null
          is_published: boolean | null
          language_code: string
          order_index: number | null
          title: string
          updated_at: string | null
          video_provider: Database["public"]["Enums"]["video_provider"] | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          content_type?: Database["public"]["Enums"]["content_type"] | null
          course_id: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          is_preview?: boolean | null
          is_published?: boolean | null
          language_code?: string
          order_index?: number | null
          title: string
          updated_at?: string | null
          video_provider?: Database["public"]["Enums"]["video_provider"] | null
          video_url?: string | null
        }
        Update: {
          content_type?: Database["public"]["Enums"]["content_type"] | null
          course_id?: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          is_preview?: boolean | null
          is_published?: boolean | null
          language_code?: string
          order_index?: number | null
          title?: string
          updated_at?: string | null
          video_provider?: Database["public"]["Enums"]["video_provider"] | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_contents_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_drafts: {
        Row: {
          created_at: string
          draft_data: NonNullable<Json>
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draft_data?: NonNullable<Json>
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          draft_data?: NonNullable<Json>
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      course_i18n: {
        Row: {
          course_id: string
          created_at: string | null
          description: string | null
          id: string
          language_code: string
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string | null
          description?: string | null
          id?: string
          language_code: string
          title: string
          updated_at?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string | null
          description?: string | null
          id?: string
          language_code?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_i18n_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_learning_sessions: {
        Row: {
          course_id: string
          created_at: string
          estimation_method: string | null
          id: string
          is_estimated: boolean
          last_heartbeat_at: string
          started_at: string
          tenant_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          estimation_method?: string | null
          id?: string
          is_estimated?: boolean
          last_heartbeat_at?: string
          started_at?: string
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          estimation_method?: string | null
          id?: string
          is_estimated?: boolean
          last_heartbeat_at?: string
          started_at?: string
          tenant_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      course_target_departments: {
        Row: {
          course_id: string
          department_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          department_id: string
        }
        Update: {
          course_id?: string
          department_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_target_departments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_target_departments_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          category_id: string | null
          created_at: string | null
          deadline: string | null
          description: string | null
          difficulty_level: string | null
          estimated_duration_hours: number | null
          id: string
          instructor_id: string | null
          is_mandatory: boolean | null
          is_sequential: boolean
          max_students: number | null
          min_learning_minutes: number
          status: string | null
          target_departments: string[] | null
          thumbnail_url: string | null
          title: string
          updated_at: string | null
          version: number | null
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string | null
          deadline?: string | null
          description?: string | null
          difficulty_level?: string | null
          estimated_duration_hours?: number | null
          id?: string
          instructor_id?: string | null
          is_mandatory?: boolean | null
          is_sequential?: boolean
          max_students?: number | null
          min_learning_minutes?: number
          status?: string | null
          target_departments?: string[] | null
          thumbnail_url?: string | null
          title: string
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          category_id?: string | null
          created_at?: string | null
          deadline?: string | null
          description?: string | null
          difficulty_level?: string | null
          estimated_duration_hours?: number | null
          id?: string
          instructor_id?: string | null
          is_mandatory?: boolean | null
          is_sequential?: boolean
          max_students?: number | null
          min_learning_minutes?: number
          status?: string | null
          target_departments?: string[] | null
          thumbnail_url?: string | null
          title?: string
          updated_at?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_data_backups: {
        Row: {
          backup_date: string
          created_at: string
          id: string
          row_data: NonNullable<Json>
          row_id: string | null
          source_table: string
        }
        ComputedFields: never
        Insert: {
          backup_date?: string
          created_at?: string
          id?: string
          row_data: NonNullable<Json>
          row_id?: string | null
          source_table: string
        }
        Update: {
          backup_date?: string
          created_at?: string
          id?: string
          row_data?: NonNullable<Json>
          row_id?: string | null
          source_table?: string
        }
        Relationships: []
      }
      departments: {
        Row: {
          code: string | null
          country: string | null
          created_at: string | null
          display_order: number | null
          id: string
          is_active: boolean | null
          name: string
          name_en: string | null
          parent_department_id: string | null
          team_name: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          country?: string | null
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          name_en?: string | null
          parent_department_id?: string | null
          team_name?: string | null
          updated_at?: string | null
        }
        Update: {
          code?: string | null
          country?: string | null
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          name_en?: string | null
          parent_department_id?: string | null
          team_name?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "departments_parent_department_id_fkey"
            columns: ["parent_department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      enrollments: {
        Row: {
          completed_at: string | null
          completion_count: number
          course_id: string
          enrolled_at: string | null
          id: string
          progress: number | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["enrollment_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completion_count?: number
          course_id: string
          enrolled_at?: string | null
          id?: string
          progress?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["enrollment_status"]
          user_id: string
        }
        Update: {
          completed_at?: string | null
          completion_count?: number
          course_id?: string
          enrolled_at?: string | null
          id?: string
          progress?: number | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["enrollment_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      error_alert_log: {
        Row: {
          admin_notes: string | null
          ai_explanation: string | null
          ai_generated_at: string | null
          ai_lovable_prompt: string | null
          created_at: string
          fingerprint: string
          id: string
          last_alerted_at: string
          message: string | null
          occurrence_count: number
          resolved_at: string | null
          resolved_by: string | null
          severity: string | null
          source: string | null
          stack: string | null
          status: string
          url: string | null
          user_agent: string | null
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          ai_explanation?: string | null
          ai_generated_at?: string | null
          ai_lovable_prompt?: string | null
          created_at?: string
          fingerprint: string
          id?: string
          last_alerted_at?: string
          message?: string | null
          occurrence_count?: number
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string | null
          source?: string | null
          stack?: string | null
          status?: string
          url?: string | null
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          ai_explanation?: string | null
          ai_generated_at?: string | null
          ai_lovable_prompt?: string | null
          created_at?: string
          fingerprint?: string
          id?: string
          last_alerted_at?: string
          message?: string | null
          occurrence_count?: number
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string | null
          source?: string | null
          stack?: string | null
          status?: string
          url?: string | null
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      learning_leader_audit: {
        Row: {
          action: string
          actor_id: string | null
          id: string
          occurred_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          id?: string
          occurred_at?: string
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          id?: string
          occurred_at?: string
          user_id?: string
        }
        Relationships: []
      }
      learning_tracks: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          description_en: string | null
          id: string
          is_sequential: boolean
          status: string
          target_branch_ids: string[] | null
          target_team_ids: string[] | null
          thumbnail_url: string | null
          title: string
          title_en: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          description_en?: string | null
          id?: string
          is_sequential?: boolean
          status?: string
          target_branch_ids?: string[] | null
          target_team_ids?: string[] | null
          thumbnail_url?: string | null
          title: string
          title_en?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          description_en?: string | null
          id?: string
          is_sequential?: boolean
          status?: string
          target_branch_ids?: string[] | null
          target_team_ids?: string[] | null
          thumbnail_url?: string | null
          title?: string
          title_en?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      learning_tracks_i18n: {
        Row: {
          created_at: string
          description: string | null
          id: string
          language_code: string
          source_description: string | null
          source_title: string | null
          title: string
          track_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          language_code: string
          source_description?: string | null
          source_title?: string | null
          title: string
          track_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          language_code?: string
          source_description?: string | null
          source_title?: string | null
          title?: string
          track_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "learning_tracks_i18n_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "learning_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_learning_records: {
        Row: {
          completed_at: string | null
          course_title: string
          course_title_en: string | null
          created_at: string
          id: string
          is_completed: boolean
          notes: string | null
          source_course_id: string | null
          source_lms: string | null
          updated_at: string
          upload_batch_id: string | null
          uploaded_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          course_title: string
          course_title_en?: string | null
          created_at?: string
          id?: string
          is_completed?: boolean
          notes?: string | null
          source_course_id?: string | null
          source_lms?: string | null
          updated_at?: string
          upload_batch_id?: string | null
          uploaded_by?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          course_title?: string
          course_title_en?: string | null
          created_at?: string
          id?: string
          is_completed?: boolean
          notes?: string | null
          source_course_id?: string | null
          source_lms?: string | null
          updated_at?: string
          upload_batch_id?: string | null
          uploaded_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      media_package_items: {
        Row: {
          caption: string | null
          content_id: string
          created_at: string
          duration_seconds: number | null
          id: string
          item_type: string
          media_url: string
          order_index: number
          overlay_autoplay: boolean
          overlay_delay_sec: number
          overlay_end_sec: number | null
          overlay_h: number | null
          overlay_loop: boolean
          overlay_muted: boolean
          overlay_opacity: number
          overlay_playback_rate: number
          overlay_show_controls: boolean
          overlay_start_sec: number | null
          overlay_thumbnail_url: string | null
          overlay_video_provider: string | null
          overlay_video_url: string | null
          overlay_volume: number
          overlay_w: number | null
          overlay_x: number | null
          overlay_y: number | null
          thumbnail_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          content_id: string
          created_at?: string
          duration_seconds?: number | null
          id?: string
          item_type: string
          media_url: string
          order_index?: number
          overlay_autoplay?: boolean
          overlay_delay_sec?: number
          overlay_end_sec?: number | null
          overlay_h?: number | null
          overlay_loop?: boolean
          overlay_muted?: boolean
          overlay_opacity?: number
          overlay_playback_rate?: number
          overlay_show_controls?: boolean
          overlay_start_sec?: number | null
          overlay_thumbnail_url?: string | null
          overlay_video_provider?: string | null
          overlay_video_url?: string | null
          overlay_volume?: number
          overlay_w?: number | null
          overlay_x?: number | null
          overlay_y?: number | null
          thumbnail_url?: string | null
          updated_at?: string
        }
        Update: {
          caption?: string | null
          content_id?: string
          created_at?: string
          duration_seconds?: number | null
          id?: string
          item_type?: string
          media_url?: string
          order_index?: number
          overlay_autoplay?: boolean
          overlay_delay_sec?: number
          overlay_end_sec?: number | null
          overlay_h?: number | null
          overlay_loop?: boolean
          overlay_muted?: boolean
          overlay_opacity?: number
          overlay_playback_rate?: number
          overlay_show_controls?: boolean
          overlay_start_sec?: number | null
          overlay_thumbnail_url?: string | null
          overlay_video_provider?: string | null
          overlay_video_url?: string | null
          overlay_volume?: number
          overlay_w?: number | null
          overlay_x?: number | null
          overlay_y?: number | null
          thumbnail_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_package_items_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "course_contents"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_completions: {
        Row: {
          course_id: number
          created_at: string
          employee_id: number
          id: number
          status: string
        }
        ComputedFields: never
        Insert: {
          course_id: number
          created_at?: string
          employee_id: number
          id?: number
          status: string
        }
        Update: {
          course_id?: number
          created_at?: string
          employee_id?: number
          id?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "migration_completions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "migration_courses"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "migration_completions_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "migration_employees"
            referencedColumns: ["employee_id"]
          },
        ]
      }
      migration_courses: {
        Row: {
          country: string
          course_id: number
          course_name: string
          created_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          country: string
          course_id: number
          course_name: string
          created_at?: string
          year: number
        }
        Update: {
          country?: string
          course_id?: number
          course_name?: string
          created_at?: string
          year?: number
        }
        Relationships: []
      }
      migration_employees: {
        Row: {
          country: string
          created_at: string
          email: string | null
          employee_id: number
          name: string
          position: string | null
          start_date: string | null
          store: string | null
        }
        ComputedFields: never
        Insert: {
          country: string
          created_at?: string
          email?: string | null
          employee_id: number
          name: string
          position?: string | null
          start_date?: string | null
          store?: string | null
        }
        Update: {
          country?: string
          created_at?: string
          email?: string | null
          employee_id?: number
          name?: string
          position?: string | null
          start_date?: string | null
          store?: string | null
        }
        Relationships: []
      }
      mygrowth_action_plans: {
        Row: {
          body: string
          created_at: string
          id: string
          original_language: string
          training_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          original_language: string
          training_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          original_language?: string
          training_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_action_plans_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_assignment_audit: {
        Row: {
          action: string
          actor_id: string
          assignment_id: string
          branch_id: string
          id: string
          occurred_at: string
          role: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          assignment_id: string
          branch_id: string
          id?: string
          occurred_at?: string
          role: string
          tenant_id: string
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          assignment_id?: string
          branch_id?: string
          id?: string
          occurred_at?: string
          role?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_assignment_audit_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_assignment_audit_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_assignment_audit_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_assignments: {
        Row: {
          active: boolean
          assigned_at: string
          assigned_by: string
          branch_id: string
          id: string
          revoked_at: string | null
          revoked_by: string | null
          role: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          assigned_at?: string
          assigned_by: string
          branch_id: string
          id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          role: string
          tenant_id: string
          user_id: string
        }
        Update: {
          active?: boolean
          assigned_at?: string
          assigned_by?: string
          branch_id?: string
          id?: string
          revoked_at?: string | null
          revoked_by?: string | null
          role?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_assignments_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_coaching_items: {
        Row: {
          created_at: string
          feedback: string | null
          id: string
          kind: string
          observed: string
          position: number
          step: string
          training_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feedback?: string | null
          id?: string
          kind: string
          observed: string
          position: number
          step: string
          training_id: string
        }
        Update: {
          created_at?: string
          feedback?: string | null
          id?: string
          kind?: string
          observed?: string
          position?: number
          step?: string
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_coaching_items_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_cxe_stores: {
        Row: {
          branch_id: string
          cxe_name: string | null
          enabled: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          cxe_name?: string | null
          enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          branch_id?: string
          cxe_name?: string | null
          enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_cxe_stores_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: true
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_education_team: {
        Row: {
          active: boolean
          country: string
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          country?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          active?: boolean
          country?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_education_team_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_events: {
        Row: {
          created_at: string
          created_by: string | null
          detail: string | null
          event_type: string
          id: string
          occurred_on: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          detail?: string | null
          event_type: string
          id?: string
          occurred_on?: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          detail?: string | null
          event_type?: string
          id?: string
          occurred_on?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mygrowth_field_coaching: {
        Row: {
          coaching_content: string | null
          coaching_result: string | null
          feedback: string | null
          hq_visit: boolean
          next_action: string | null
          observation: string | null
          training_id: string
        }
        ComputedFields: never
        Insert: {
          coaching_content?: string | null
          coaching_result?: string | null
          feedback?: string | null
          hq_visit?: boolean
          next_action?: string | null
          observation?: string | null
          training_id: string
        }
        Update: {
          coaching_content?: string | null
          coaching_result?: string | null
          feedback?: string | null
          hq_visit?: boolean
          next_action?: string | null
          observation?: string | null
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_field_coaching_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: true
            referencedRelation: "mygrowth_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_followup_audit: {
        Row: {
          assessed_at: string
          assessed_by: string
          assessor_name: string
          id: string
          note: string
          plan_body: string
          plan_id: string
          plan_language: string
          plan_updated_at: string
          request_id: string
          status: string
          version: number
        }
        ComputedFields: never
        Insert: {
          assessed_at?: string
          assessed_by: string
          assessor_name: string
          id?: string
          note: string
          plan_body: string
          plan_id: string
          plan_language: string
          plan_updated_at: string
          request_id: string
          status: string
          version: number
        }
        Update: {
          assessed_at?: string
          assessed_by?: string
          assessor_name?: string
          id?: string
          note?: string
          plan_body?: string
          plan_id?: string
          plan_language?: string
          plan_updated_at?: string
          request_id?: string
          status?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_followup_audit_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_action_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_hq_visibility: {
        Row: {
          enabled: boolean
          id: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      mygrowth_hq_visibility_audit: {
        Row: {
          actor_id: string
          enabled: boolean
          id: string
          occurred_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          enabled: boolean
          id?: string
          occurred_at?: string
        }
        Update: {
          actor_id?: string
          enabled?: boolean
          id?: string
          occurred_at?: string
        }
        Relationships: []
      }
      mygrowth_instructors: {
        Row: {
          active: boolean
          affiliation: string | null
          course_ids: string[]
          created_at: string
          created_by: string
          id: string
          kind: string
          name: string
          note: string | null
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          affiliation?: string | null
          course_ids?: string[]
          created_at?: string
          created_by: string
          id?: string
          kind: string
          name: string
          note?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          affiliation?: string | null
          course_ids?: string[]
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          name?: string
          note?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_instructors_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_kpi_api_keys: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_test: boolean
          key_hash: string
          key_prefix: string
          label: string
          last_used_at: string | null
          revoked_at: string | null
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_test?: boolean
          key_hash: string
          key_prefix: string
          label?: string
          last_used_at?: string | null
          revoked_at?: string | null
          vendor_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_test?: boolean
          key_hash?: string
          key_prefix?: string
          label?: string
          last_used_at?: string | null
          revoked_at?: string | null
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_kpi_api_keys_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_kpi_vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_kpi_ingest_logs: {
        Row: {
          errors: NonNullable<Json>
          failed: number
          id: string
          key_id: string | null
          received_at: string
          status: string
          succeeded: number
          total: number
          vendor_id: string | null
        }
        ComputedFields: never
        Insert: {
          errors?: NonNullable<Json>
          failed?: number
          id?: string
          key_id?: string | null
          received_at?: string
          status: string
          succeeded?: number
          total?: number
          vendor_id?: string | null
        }
        Update: {
          errors?: NonNullable<Json>
          failed?: number
          id?: string
          key_id?: string | null
          received_at?: string
          status?: string
          succeeded?: number
          total?: number
          vendor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_kpi_ingest_logs_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_kpi_api_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_kpi_ingest_logs_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_kpi_vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_kpi_metrics: {
        Row: {
          active: boolean
          code: string
          created_at: string
          description: string
          name: string
          tenant_id: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          description?: string
          name: string
          tenant_id: string
          unit: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          description?: string
          name?: string
          tenant_id?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_kpi_metrics_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_kpi_values: {
        Row: {
          branch_id: string
          id: string
          metric_code: string
          period: string
          received_at: string
          tenant_id: string
          unit: string
          user_id: string
          value: number
          vendor_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          id?: string
          metric_code: string
          period: string
          received_at?: string
          tenant_id: string
          unit: string
          user_id: string
          value: number
          vendor_id: string
        }
        Update: {
          branch_id?: string
          id?: string
          metric_code?: string
          period?: string
          received_at?: string
          tenant_id?: string
          unit?: string
          user_id?: string
          value?: number
          vendor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_kpi_values_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_kpi_values_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_kpi_values_tenant_id_metric_code_fkey"
            columns: ["tenant_id", "metric_code"]
            isOneToOne: false
            referencedRelation: "mygrowth_kpi_metrics"
            referencedColumns: ["tenant_id", "code"]
          },
          {
            foreignKeyName: "mygrowth_kpi_values_vendor_id_fkey"
            columns: ["vendor_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_kpi_vendors"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_kpi_vendors: {
        Row: {
          active: boolean
          allowed_ips: string[]
          created_at: string
          created_by: string | null
          id: string
          name: string
          tenant_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          allowed_ips?: string[]
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          tenant_id: string
        }
        Update: {
          active?: boolean
          allowed_ips?: string[]
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_kpi_vendors_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_ll_files: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          bytes: number
          content_id: string
          created_at: string
          filename: string
          id: string
          object_path: string
          ready: boolean
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          bytes: number
          content_id: string
          created_at?: string
          filename: string
          id?: string
          object_path: string
          ready?: boolean
          uploaded_by: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          bytes?: number
          content_id?: string
          created_at?: string
          filename?: string
          id?: string
          object_path?: string
          ready?: boolean
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_ll_files_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_ll_weekly_contents"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_ll_report_feedback: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          report_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          report_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          report_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_ll_report_feedback_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_ll_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_ll_reports: {
        Row: {
          body: string
          branch_id: string
          created_at: string
          id: string
          leader_id: string
          month: number
          original_language: string
          tenant_id: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          body: string
          branch_id: string
          created_at?: string
          id?: string
          leader_id: string
          month: number
          original_language: string
          tenant_id: string
          updated_at?: string
          year: number
        }
        Update: {
          body?: string
          branch_id?: string
          created_at?: string
          id?: string
          leader_id?: string
          month?: number
          original_language?: string
          tenant_id?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_ll_reports_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_ll_reports_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_ll_schedules: {
        Row: {
          attendee_ids: string[]
          branch_id: string
          canceled_at: string | null
          content_id: string | null
          created_at: string
          id: string
          kind: string
          leader_id: string
          note: string | null
          schedule_date: string
          tenant_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendee_ids?: string[]
          branch_id: string
          canceled_at?: string | null
          content_id?: string | null
          created_at?: string
          id?: string
          kind: string
          leader_id: string
          note?: string | null
          schedule_date: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          attendee_ids?: string[]
          branch_id?: string
          canceled_at?: string | null
          content_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          leader_id?: string
          note?: string | null
          schedule_date?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_ll_schedules_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_ll_schedules_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_ll_weekly_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_ll_schedules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_ll_weekly_contents: {
        Row: {
          archived_at: string | null
          common_apply: boolean
          content_type: string
          created_at: string
          created_by: string
          guide_rows: Json | null
          id: string
          items: NonNullable<Json>
          main_topic: string | null
          month: number
          monthly_meeting: string | null
          product: string | null
          target_country: string | null
          tenant_id: string
          title: string
          updated_at: string
          week: number
          year: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          common_apply?: boolean
          content_type: string
          created_at?: string
          created_by: string
          guide_rows?: Json | null
          id?: string
          items: NonNullable<Json>
          main_topic?: string | null
          month: number
          monthly_meeting?: string | null
          product?: string | null
          target_country?: string | null
          tenant_id: string
          title: string
          updated_at?: string
          week: number
          year: number
        }
        Update: {
          archived_at?: string | null
          common_apply?: boolean
          content_type?: string
          created_at?: string
          created_by?: string
          guide_rows?: Json | null
          id?: string
          items?: NonNullable<Json>
          main_topic?: string | null
          month?: number
          monthly_meeting?: string | null
          product?: string | null
          target_country?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
          week?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_ll_weekly_contents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_manager_coaching: {
        Row: {
          feedback: string
          next_action: string | null
          observation: string | null
          original_language: string
          related_material: string | null
          training_id: string
        }
        ComputedFields: never
        Insert: {
          feedback: string
          next_action?: string | null
          observation?: string | null
          original_language: string
          related_material?: string | null
          training_id: string
        }
        Update: {
          feedback?: string
          next_action?: string | null
          observation?: string | null
          original_language?: string
          related_material?: string | null
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_manager_coaching_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: true
            referencedRelation: "mygrowth_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_material_tickets: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          material_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          material_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          material_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_material_tickets_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_materials"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_materials: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          bytes: number
          created_at: string
          filename: string
          id: string
          object_path: string
          ready: boolean
          training_id: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          bytes: number
          created_at?: string
          filename: string
          id?: string
          object_path: string
          ready?: boolean
          training_id: string
          uploaded_by: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          bytes?: number
          created_at?: string
          filename?: string
          id?: string
          object_path?: string
          ready?: boolean
          training_id?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_materials_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_offline_course_schedules: {
        Row: {
          course_id: string
          created_at: string
          created_by: string
          end_time: string | null
          id: string
          location: string
          note: string | null
          session_date: string
          start_time: string
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          created_by: string
          end_time?: string | null
          id?: string
          location: string
          note?: string | null
          session_date: string
          start_time: string
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string
          created_by?: string
          end_time?: string | null
          id?: string
          location?: string
          note?: string | null
          session_date?: string
          start_time?: string
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_offline_course_schedules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_offline_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_offline_courses: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          default_location: string | null
          default_minutes: number
          description: string | null
          id: string
          tenant_id: string
          title: string
          training_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by: string
          default_location?: string | null
          default_minutes: number
          description?: string | null
          id?: string
          tenant_id: string
          title: string
          training_type: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          default_location?: string | null
          default_minutes?: number
          description?: string | null
          id?: string
          tenant_id?: string
          title?: string
          training_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_offline_courses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_records: {
        Row: {
          actual_minutes: number | null
          branch_id: string | null
          created_at: string
          created_by: string | null
          detail: string | null
          id: string
          occurred_on: string
          planned_minutes: number | null
          record_type: string
          source_id: string
          source_table: string
          status: string
          tenant_id: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_minutes?: number | null
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          detail?: string | null
          id?: string
          occurred_on?: string
          planned_minutes?: number | null
          record_type: string
          source_id: string
          source_table: string
          status?: string
          tenant_id?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          actual_minutes?: number | null
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          detail?: string | null
          id?: string
          occurred_on?: string
          planned_minutes?: number | null
          record_type?: string
          source_id?: string
          source_table?: string
          status?: string
          tenant_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_records_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_related_courses: {
        Row: {
          course_id: string
          linked_at: string
          linked_by: string
          training_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          linked_at?: string
          linked_by: string
          training_id: string
        }
        Update: {
          course_id?: string
          linked_at?: string
          linked_by?: string
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_related_courses_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_related_courses_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_reviewers: {
        Row: {
          created_at: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          note?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          note?: string | null
          user_id?: string
        }
        Relationships: []
      }
      mygrowth_staff_registry: {
        Row: {
          active: boolean
          branch_id: string
          is_senior: boolean
          tenant_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          branch_id: string
          is_senior?: boolean
          tenant_id: string
          user_id: string
        }
        Update: {
          active?: boolean
          branch_id?: string
          is_senior?: boolean
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_staff_registry_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_staff_registry_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_survey_responses: {
        Row: {
          answers: NonNullable<Json>
          id: string
          submitted_at: string
          survey_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers: NonNullable<Json>
          id?: string
          submitted_at?: string
          survey_id: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          id?: string
          submitted_at?: string
          survey_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_survey_responses_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_survey_templates: {
        Row: {
          archived_at: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          questions: NonNullable<Json>
          tenant_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          questions: NonNullable<Json>
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          questions?: NonNullable<Json>
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_survey_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_surveys: {
        Row: {
          anonymous: boolean
          created_at: string
          created_by: string
          description: string | null
          id: string
          questions: NonNullable<Json>
          status: string
          template_id: string | null
          tenant_id: string
          title: string
          training_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anonymous?: boolean
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          questions: NonNullable<Json>
          status?: string
          template_id?: string | null
          tenant_id: string
          title: string
          training_id: string
          updated_at?: string
        }
        Update: {
          anonymous?: boolean
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          questions?: NonNullable<Json>
          status?: string
          template_id?: string | null
          tenant_id?: string
          title?: string
          training_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_surveys_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_survey_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_surveys_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_surveys_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: true
            referencedRelation: "mygrowth_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_training_attendance_audit: {
        Row: {
          after_attendees: string[]
          before_attendees: string[]
          changed_at: string
          changed_by: string
          id: string
          training_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          after_attendees: string[]
          before_attendees: string[]
          changed_at?: string
          changed_by: string
          id?: string
          training_id: string
          version: number
        }
        Update: {
          after_attendees?: string[]
          before_attendees?: string[]
          changed_at?: string
          changed_by?: string
          id?: string
          training_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_training_attendance_audit_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_training_targets: {
        Row: {
          attendance_status: string
          branch_id: string
          created_at: string
          status: string
          tenant_id: string
          training_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attendance_status?: string
          branch_id: string
          created_at?: string
          status?: string
          tenant_id: string
          training_id: string
          user_id: string
        }
        Update: {
          attendance_status?: string
          branch_id?: string
          created_at?: string
          status?: string
          tenant_id?: string
          training_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_training_targets_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_training_targets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_training_targets_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      mygrowth_trainings: {
        Row: {
          actual_minutes: number | null
          attendance_updated_at: string | null
          attendance_updated_by: string | null
          attendance_version: number
          branch_id: string
          created_at: string
          created_by: string
          id: string
          location: string
          planned_minutes: number | null
          record_mode: string
          related_courses_version: number
          request_id: string
          request_payload: NonNullable<Json>
          session_kind: string
          started_time: string | null
          summary: string | null
          tenant_id: string
          title: string
          trainer_id: string
          training_date: string
          training_type: string
        }
        ComputedFields: never
        Insert: {
          actual_minutes?: number | null
          attendance_updated_at?: string | null
          attendance_updated_by?: string | null
          attendance_version?: number
          branch_id: string
          created_at?: string
          created_by: string
          id?: string
          location: string
          planned_minutes?: number | null
          record_mode?: string
          related_courses_version?: number
          request_id: string
          request_payload: NonNullable<Json>
          session_kind?: string
          started_time?: string | null
          summary?: string | null
          tenant_id: string
          title: string
          trainer_id: string
          training_date: string
          training_type: string
        }
        Update: {
          actual_minutes?: number | null
          attendance_updated_at?: string | null
          attendance_updated_by?: string | null
          attendance_version?: number
          branch_id?: string
          created_at?: string
          created_by?: string
          id?: string
          location?: string
          planned_minutes?: number | null
          record_mode?: string
          related_courses_version?: number
          request_id?: string
          request_payload?: NonNullable<Json>
          session_kind?: string
          started_time?: string | null
          summary?: string | null
          tenant_id?: string
          title?: string
          trainer_id?: string
          training_date?: string
          training_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "mygrowth_trainings_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mygrowth_trainings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_url: string | null
          created_at: string | null
          id: string
          is_read: boolean | null
          message: string
          message_i18n: Json | null
          mygrowth_event: string | null
          mygrowth_plan_id: string | null
          mygrowth_training_id: string | null
          title: string
          title_i18n: Json | null
          type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          message_i18n?: Json | null
          mygrowth_event?: string | null
          mygrowth_plan_id?: string | null
          mygrowth_training_id?: string | null
          title: string
          title_i18n?: Json | null
          type?: string | null
          user_id: string
        }
        Update: {
          action_url?: string | null
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          message_i18n?: Json | null
          mygrowth_event?: string | null
          mygrowth_plan_id?: string | null
          mygrowth_training_id?: string | null
          title?: string
          title_i18n?: Json | null
          type?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_mygrowth_plan_id_fkey"
            columns: ["mygrowth_plan_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_action_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_mygrowth_training_id_fkey"
            columns: ["mygrowth_training_id"]
            isOneToOne: false
            referencedRelation: "mygrowth_trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_updates: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          message: string
          pwa_only: boolean
          require_reload: boolean
          severity: string
          target_audience: string
          title: string
          version: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          message: string
          pwa_only?: boolean
          require_reload?: boolean
          severity?: string
          target_audience?: string
          title: string
          version: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          message?: string
          pwa_only?: boolean
          require_reload?: boolean
          severity?: string
          target_audience?: string
          title?: string
          version?: string
        }
        Relationships: []
      }
      point_history: {
        Row: {
          action_type: string
          created_at: string | null
          description: string | null
          id: string
          points: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string | null
          description?: string | null
          id?: string
          points: number
          user_id: string
        }
        Update: {
          action_type?: string
          created_at?: string | null
          description?: string | null
          id?: string
          points?: number
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          department: string | null
          department_id: string | null
          email: string | null
          employee_id: string | null
          full_name: string | null
          phone_number: string | null
          position: string | null
          team_name: string | null
          tenant_id: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          department?: string | null
          department_id?: string | null
          email?: string | null
          employee_id?: string | null
          full_name?: string | null
          phone_number?: string | null
          position?: string | null
          team_name?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          department?: string | null
          department_id?: string | null
          email?: string | null
          employee_id?: string | null
          full_name?: string | null
          phone_number?: string | null
          position?: string | null
          team_name?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pwa_settings: {
        Row: {
          app_name: string
          background_color: string
          created_at: string
          description: string
          id: string
          install_prompt_enabled: boolean
          install_prompt_interval_days: number
          short_name: string
          singleton: boolean
          theme_color: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          app_name?: string
          background_color?: string
          created_at?: string
          description?: string
          id?: string
          install_prompt_enabled?: boolean
          install_prompt_interval_days?: number
          short_name?: string
          singleton?: boolean
          theme_color?: string
          updated_at?: string
        }
        Update: {
          app_name?: string
          background_color?: string
          created_at?: string
          description?: string
          id?: string
          install_prompt_enabled?: boolean
          install_prompt_interval_days?: number
          short_name?: string
          singleton?: boolean
          theme_color?: string
          updated_at?: string
        }
        Relationships: []
      }
      sauron_agent_config: {
        Row: {
          cron_token: string
          id: number
          last_error: string | null
          last_error_sync_at: string | null
          last_push_at: string | null
          last_status: string | null
          lovable_project_id: string
          project_name: string | null
          registered: boolean | null
          sauron_url: string
          secret: string
        }
        ComputedFields: never
        Insert: {
          cron_token?: string
          id?: number
          last_error?: string | null
          last_error_sync_at?: string | null
          last_push_at?: string | null
          last_status?: string | null
          lovable_project_id?: string
          project_name?: string | null
          registered?: boolean | null
          sauron_url?: string
          secret?: string
        }
        Update: {
          cron_token?: string
          id?: number
          last_error?: string | null
          last_error_sync_at?: string | null
          last_push_at?: string | null
          last_status?: string | null
          lovable_project_id?: string
          project_name?: string | null
          registered?: boolean | null
          sauron_url?: string
          secret?: string
        }
        Relationships: []
      }
      scan_fix_audit: {
        Row: {
          affected_count: number
          applied_at: string
          applied_by: string | null
          check_id: string
          error_message: string | null
          fix_action: string
          id: string
          request_payload: Json | null
          result_payload: Json | null
          success: boolean
        }
        ComputedFields: never
        Insert: {
          affected_count?: number
          applied_at?: string
          applied_by?: string | null
          check_id: string
          error_message?: string | null
          fix_action: string
          id?: string
          request_payload?: Json | null
          result_payload?: Json | null
          success?: boolean
        }
        Update: {
          affected_count?: number
          applied_at?: string
          applied_by?: string | null
          check_id?: string
          error_message?: string | null
          fix_action?: string
          id?: string
          request_payload?: Json | null
          result_payload?: Json | null
          success?: boolean
        }
        Relationships: []
      }
      scan_results: {
        Row: {
          created_at: string
          duration_ms: number
          error_count: number
          id: string
          ok_count: number
          results: NonNullable<Json>
          scanned_at: string
          scanned_by: string | null
          total_findings: number
          warning_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number
          error_count?: number
          id?: string
          ok_count?: number
          results?: NonNullable<Json>
          scanned_at?: string
          scanned_by?: string | null
          total_findings?: number
          warning_count?: number
        }
        Update: {
          created_at?: string
          duration_ms?: number
          error_count?: number
          id?: string
          ok_count?: number
          results?: NonNullable<Json>
          scanned_at?: string
          scanned_by?: string | null
          total_findings?: number
          warning_count?: number
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      survey_answers: {
        Row: {
          answer_text: string | null
          answer_value: number | null
          created_at: string
          id: string
          question_id: string
          response_id: string
        }
        ComputedFields: never
        Insert: {
          answer_text?: string | null
          answer_value?: number | null
          created_at?: string
          id?: string
          question_id: string
          response_id: string
        }
        Update: {
          answer_text?: string | null
          answer_value?: number | null
          created_at?: string
          id?: string
          question_id?: string
          response_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "survey_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "survey_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "survey_answers_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: false
            referencedRelation: "survey_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      survey_questions: {
        Row: {
          created_at: string
          id: string
          is_required: boolean
          options: Json | null
          options_en: Json | null
          order_index: number
          question_text: string
          question_text_en: string | null
          question_type: Database["public"]["Enums"]["survey_question_type"]
          survey_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_required?: boolean
          options?: Json | null
          options_en?: Json | null
          order_index?: number
          question_text: string
          question_text_en?: string | null
          question_type?: Database["public"]["Enums"]["survey_question_type"]
          survey_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_required?: boolean
          options?: Json | null
          options_en?: Json | null
          order_index?: number
          question_text?: string
          question_text_en?: string | null
          question_type?: Database["public"]["Enums"]["survey_question_type"]
          survey_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "survey_questions_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      survey_responses: {
        Row: {
          completed_at: string
          created_at: string
          id: string
          survey_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          created_at?: string
          id?: string
          survey_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          created_at?: string
          id?: string
          survey_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "survey_responses_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      surveys: {
        Row: {
          course_id: string
          created_at: string
          created_by: string | null
          description: string | null
          description_en: string | null
          id: string
          is_active: boolean
          title: string
          title_en: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          description_en?: string | null
          id?: string
          is_active?: boolean
          title: string
          title_en?: string | null
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          description_en?: string | null
          id?: string
          is_active?: boolean
          title?: string
          title_en?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "surveys_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      tenants: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          created_at: string
          domain: string | null
          id: string
          is_active: boolean | null
          monthly_storage_limit_gb: number | null
          monthly_traffic_limit_gb: number | null
          name: string
          notes: string | null
          plan: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          domain?: string | null
          id?: string
          is_active?: boolean | null
          monthly_storage_limit_gb?: number | null
          monthly_traffic_limit_gb?: number | null
          name: string
          notes?: string | null
          plan?: string | null
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          domain?: string | null
          id?: string
          is_active?: boolean | null
          monthly_storage_limit_gb?: number | null
          monthly_traffic_limit_gb?: number | null
          name?: string
          notes?: string | null
          plan?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      track_enrollments: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          completed_at: string | null
          id: string
          status: string
          track_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          completed_at?: string | null
          id?: string
          status?: string
          track_id: string
          user_id: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          completed_at?: string | null
          id?: string
          status?: string
          track_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "track_enrollments_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "learning_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      track_stage_courses: {
        Row: {
          course_id: string
          created_at: string
          id: string
          order_index: number
          stage_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          order_index?: number
          stage_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          order_index?: number
          stage_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "track_stage_courses_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "track_stage_courses_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "track_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      track_stages: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          name_en: string | null
          order_index: number
          track_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          name_en?: string | null
          order_index?: number
          track_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          name_en?: string | null
          order_index?: number
          track_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "track_stages_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "learning_tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      track_stages_i18n: {
        Row: {
          created_at: string
          description: string | null
          id: string
          language_code: string
          name: string
          source_name: string | null
          stage_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          language_code: string
          name: string
          source_name?: string | null
          stage_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          language_code?: string
          name?: string
          source_name?: string | null
          stage_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "track_stages_i18n_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "track_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      traffic_logs: {
        Row: {
          content_id: string | null
          course_id: string | null
          created_at: string
          estimated_bytes: number | null
          event_type: string
          id: string
          metadata: Json | null
          page_path: string | null
          tenant_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content_id?: string | null
          course_id?: string | null
          created_at?: string
          estimated_bytes?: number | null
          event_type: string
          id?: string
          metadata?: Json | null
          page_path?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Update: {
          content_id?: string | null
          course_id?: string | null
          created_at?: string
          estimated_bytes?: number | null
          event_type?: string
          id?: string
          metadata?: Json | null
          page_path?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "traffic_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ui_translations: {
        Row: {
          created_at: string
          id: string
          key: string
          language_code: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key: string
          language_code: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          language_code?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          badge_id: string
          earned_at: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_id: string
          earned_at?: string | null
          id?: string
          user_id: string
        }
        Update: {
          badge_id?: string
          earned_at?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_department_roles: {
        Row: {
          created_at: string | null
          department_id: string
          dept_role: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          department_id: string
          dept_role: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          department_id?: string
          dept_role?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_department_roles_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_gamification: {
        Row: {
          created_at: string | null
          experience_points: number | null
          id: string
          last_activity_date: string | null
          level: number | null
          streak_days: number | null
          total_points: number | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          experience_points?: number | null
          id?: string
          last_activity_date?: string | null
          level?: number | null
          streak_days?: number | null
          total_points?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          experience_points?: number | null
          id?: string
          last_activity_date?: string | null
          level?: number | null
          streak_days?: number | null
          total_points?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          created_at: string
          id: string
          login_at: string
          logout_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          login_at?: string
          logout_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          login_at?: string
          logout_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      video_assets: {
        Row: {
          created_at: string
          description: string | null
          duration_minutes: number | null
          file_size_mb: number | null
          id: string
          thumbnail_url: string | null
          title: string
          updated_at: string
          uploaded_by: string
          video_provider: string
          video_url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          file_size_mb?: number | null
          id?: string
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          uploaded_by: string
          video_provider?: string
          video_url: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          file_size_mb?: number | null
          id?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          uploaded_by?: string
          video_provider?: string
          video_url?: string
        }
        Relationships: []
      }
      video_package_items: {
        Row: {
          content_id: string
          created_at: string
          duration_seconds: number | null
          id: string
          language_code: string
          order_index: number
          thumbnail_url: string | null
          title: string | null
          updated_at: string
          video_asset_id: string | null
          video_provider: string | null
          video_url: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          created_at?: string
          duration_seconds?: number | null
          id?: string
          language_code?: string
          order_index?: number
          thumbnail_url?: string | null
          title?: string | null
          updated_at?: string
          video_asset_id?: string | null
          video_provider?: string | null
          video_url: string
        }
        Update: {
          content_id?: string
          created_at?: string
          duration_seconds?: number | null
          id?: string
          language_code?: string
          order_index?: number
          thumbnail_url?: string | null
          title?: string | null
          updated_at?: string
          video_asset_id?: string | null
          video_provider?: string | null
          video_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_package_items_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "course_contents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_package_items_video_asset_id_fkey"
            columns: ["video_asset_id"]
            isOneToOne: false
            referencedRelation: "video_assets"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _backup_tables: { Args: Record<PropertyKey, never>; Returns: string[] }
      _dashboard_filter_ints: {
        Args: { p_filters: Json; p_key: string }
        Returns: number[]
      }
      _dashboard_filter_texts: {
        Args: { p_filters: Json; p_key: string }
        Returns: string[]
      }
      _dashboard_filter_uuids: {
        Args: { p_filters: Json; p_key: string }
        Returns: string[]
      }
      _restore_one_table: {
        Args: { p_backup_date: string; p_table: string }
        Returns: number
      }
      admin_course_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_dashboard_insights: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_dashboard_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_learning_leader_history: {
        Args: { _user_id: string }
        Returns: {
          action: string
          actor_name: string
          occurred_at: string
        }[]
      }
      admin_set_learning_leader: {
        Args: { _grant: boolean; _user_id: string }
        Returns: boolean
      }
      admin_site_summary_today: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      assign_track_to_department: {
        Args: { p_department_id: string; p_track_id: string }
        Returns: Json
      }
      assign_track_to_user: {
        Args: { p_track_id: string; p_user_id: string }
        Returns: Json
      }
      award_points: {
        Args: {
          p_action_type: string
          p_description?: string
          p_points: number
          p_user_id: string
        }
        Returns: undefined
      }
      can_view_assessment_i18n: {
        Args: { _assessment_id: string; _user_id: string }
        Returns: boolean
      }
      can_view_assessment_question_i18n: {
        Args: { _question_id: string; _user_id: string }
        Returns: boolean
      }
      check_and_award_badges: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      dashboard_access_heatmap: {
        Args: { p_filters?: Json; p_leader_id?: string }
        Returns: Json
      }
      dashboard_caller_allowed: {
        Args: { p_leader_id: string }
        Returns: boolean
      }
      dashboard_dropoff_courses: {
        Args: { p_filters?: Json; p_leader_id?: string; p_limit?: number }
        Returns: Json
      }
      dashboard_filtered_user_ids: {
        Args: { p_filters?: Json; p_leader_id?: string }
        Returns: {
          user_id: string
        }[]
      }
      dashboard_learner_details: {
        Args: {
          p_filters?: Json
          p_leader_id?: string
          p_limit?: number
          p_sort_by?: string
        }
        Returns: Json
      }
      dashboard_metrics: {
        Args: { p_filters?: Json; p_leader_id?: string }
        Returns: Json
      }
      dashboard_sparklines: { Args: { p_days?: number }; Returns: Json }
      dashboard_weekly_summary: {
        Args: { p_filters?: Json; p_leader_id?: string }
        Returns: Json
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      finalize_course_completion_if_eligible: {
        Args: { _course_id: string; _user_id: string }
        Returns: boolean
      }
      get_assessment_questions_for_student: {
        Args: { p_assessment_id: string }
        Returns: {
          assessment_id: string
          hint: string
          id: string
          options: Json
          order_index: number
          points: number
          question_text: string
          question_type: Database["public"]["Enums"]["question_type"]
        }[]
      }
      get_assessment_questions_with_answers: {
        Args: { p_assessment_id: string }
        Returns: {
          assessment_id: string
          correct_answer: string
          explanation: string
          hint: string
          id: string
          options: Json
          order_index: number
          points: number
          question_text: string
          question_type: Database["public"]["Enums"]["question_type"]
        }[]
      }
      get_backup_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          backup_date: string
          row_count: number
          source_table: string
        }[]
      }
      get_leader_scope_dept_ids: {
        Args: { _leader_id: string }
        Returns: string[]
      }
      get_leaderboard: {
        Args: { _limit?: number }
        Returns: {
          level: number
          total_points: number
          user_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_course_completion_eligible: {
        Args: { _course_id: string; _user_id: string }
        Returns: boolean
      }
      is_learning_leader: { Args: { _user_id: string }; Returns: boolean }
      is_learning_manager_position: {
        Args: { _position: string }
        Returns: boolean
      }
      is_mygrowth_reviewer: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_user_in_leader_scope: {
        Args: { _leader_id: string; _target_user_id: string }
        Returns: boolean
      }
      kpi_admin_values: {
        Args: { _from: string; _to: string }
        Returns: {
          branch_name: string
          email: string
          full_name: string
          metric_code: string
          metric_name: string
          period: string
          received_at: string
          unit: string
          user_id: string
          value: number
          vendor: string
        }[]
      }
      kpi_is_ops_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      kpi_ops_tenant: { Args: Record<PropertyKey, never>; Returns: string }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      mygrowth_admin_tenant: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      mygrowth_assignment_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          assigned_at: string
          assignment_id: string
          branch_id: string
          branch_name: string
          full_name: string
          role: string
          user_id: string
        }[]
      }
      mygrowth_attendance_detail: {
        Args: { _training_id: string }
        Returns: Json
      }
      mygrowth_attendance_save: {
        Args: {
          _attended_ids: string[]
          _expected_version: number
          _training_id: string
        }
        Returns: number
      }
      mygrowth_branch_material_trainings: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mygrowth_can_appoint: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      mygrowth_coaching_focus: {
        Args: Record<PropertyKey, never>
        Returns: {
          steps: string[]
          training_id: string
        }[]
      }
      mygrowth_coaching_items_for: {
        Args: { _training: string }
        Returns: {
          feedback: string
          kind: string
          observed: string
          step: string
        }[]
      }
      mygrowth_course_company_scope: {
        Args: { _course: string; _tenant: string }
        Returns: boolean
      }
      mygrowth_course_list: { Args: Record<PropertyKey, never>; Returns: Json }
      mygrowth_course_save:
        | {
            Args: {
              _active: boolean
              _default_minutes: number
              _description: string
              _id: string
              _title: string
              _training_type: string
            }
            Returns: string
          }
        | {
            Args: {
              _active: boolean
              _default_location: string
              _default_minutes: number
              _description: string
              _id: string
              _title: string
              _training_type: string
            }
            Returns: string
          }
      mygrowth_course_schedule_delete: {
        Args: { _id: string }
        Returns: undefined
      }
      mygrowth_course_schedule_save: {
        Args: {
          _course_id: string
          _end_time: string
          _id: string
          _location: string
          _note: string
          _session_date: string
          _start_time: string
        }
        Returns: string
      }
      mygrowth_create_field_coaching: {
        Args: {
          _actual_minutes: number
          _branch_id: string
          _feedback: string
          _location: string
          _next_action: string
          _observation: string
          _planned_minutes: number
          _request_id: string
          _target_ids: string[]
          _title: string
          _trainer_id: string
          _training_date: string
        }
        Returns: string
      }
      mygrowth_create_manager_coaching: {
        Args: {
          _actual_minutes: number
          _branch_id: string
          _feedback: string
          _location: string
          _next_action: string
          _observation: string
          _original_language: string
          _planned_minutes: number
          _request_id: string
          _target_ids: string[]
          _title: string
          _trainer_id: string
          _training_date: string
        }
        Returns: string
      }
      mygrowth_create_training: {
        Args: {
          _actual_minutes: number
          _branch_id: string
          _location: string
          _planned_minutes: number
          _request_id: string
          _summary: string
          _target_ids: string[]
          _title: string
          _trainer_id: string
          _training_date: string
          _training_type: string
        }
        Returns: string
      }
      mygrowth_current_owner_target: {
        Args: { _training: string }
        Returns: boolean
      }
      mygrowth_cxe_store_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch_id: string
          branch_name: string
          configured: boolean
          country: string
          cxe_name: string
          enabled: boolean
          updated_at: string
        }[]
      }
      mygrowth_cxe_store_save: {
        Args: { _branch: string; _cxe_name: string; _enabled: boolean }
        Returns: undefined
      }
      mygrowth_edu_tenant: { Args: Record<PropertyKey, never>; Returns: string }
      mygrowth_elearning_reference: {
        Args: Record<PropertyKey, never>
        Returns: {
          completed_at: string
          completion_count: number
          course_title: string
          enrolled_at: string
          enrollment_id: string
          progress: number
          status: string
        }[]
      }
      mygrowth_employee_feed: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mygrowth_employee_read_scope: {
        Args: { _employee: string }
        Returns: boolean
      }
      mygrowth_field_coaching_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          actual_minutes: number
          branch_name: string
          created_at: string
          feedback: string
          id: string
          location: string
          next_action: string
          observation: string
          planned_minutes: number
          summary: string
          target_count: number
          title: string
          trainer_name: string
          training_date: string
          training_type: string
        }[]
      }
      mygrowth_field_coaching_records: {
        Args: Record<PropertyKey, never>
        Returns: {
          actual_minutes: number
          branch_name: string
          coached_names: string[]
          coaching_content: string
          coaching_result: string
          created_at: string
          feedback: string
          id: string
          location: string
          next_action: string
          observation: string
          planned_minutes: number
          record_mode: string
          started_time: string
          summary: string
          target_count: number
          title: string
          trainer_name: string
          training_date: string
          training_type: string
        }[]
      }
      mygrowth_followup_detail: { Args: { _plan_id: string }; Returns: Json }
      mygrowth_followup_staff_scope: {
        Args: { _plan_id: string }
        Returns: boolean
      }
      mygrowth_growth_stats: {
        Args: { _branch?: string; _from: string; _to: string }
        Returns: Json
      }
      mygrowth_has_branch_role: {
        Args: { _branch_id: string; _role: string }
        Returns: boolean
      }
      mygrowth_hq_open: { Args: Record<PropertyKey, never>; Returns: boolean }
      mygrowth_hq_visibility_state: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mygrowth_instructor_list: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mygrowth_instructor_save: {
        Args: {
          _active: boolean
          _affiliation: string
          _course_ids: string[]
          _id: string
          _kind: string
          _name: string
          _note: string
        }
        Returns: string
      }
      mygrowth_kpi_admin_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mygrowth_kpi_edu_tenant: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      mygrowth_kpi_ingest: {
        Args: { _client_ip: string; _key_hash: string; _records: Json }
        Returns: Json
      }
      mygrowth_kpi_issue_key: {
        Args: { _is_test: boolean; _label: string; _vendor: string }
        Returns: Json
      }
      mygrowth_kpi_revoke_key: { Args: { _key: string }; Returns: undefined }
      mygrowth_kpi_save_metric: {
        Args: {
          _active: boolean
          _code: string
          _description: string
          _name: string
          _unit: string
        }
        Returns: undefined
      }
      mygrowth_kpi_save_vendor: {
        Args: {
          _active: boolean
          _allowed_ips: string[]
          _id: string
          _name: string
        }
        Returns: string
      }
      mygrowth_kpi_values_list: {
        Args: { _from: string; _to: string }
        Returns: {
          branch_name: string
          full_name: string
          metric_code: string
          metric_name: string
          period: string
          received_at: string
          unit: string
          user_id: string
          value: number
          vendor: string
        }[]
      }
      mygrowth_learning_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          actual_minutes: number
          branch_name: string
          completion_count: number
          detail: string
          feed_key: string
          occurred_on: string
          planned_minutes: number
          progress: number
          record_type: string
          status: string
          title: string
        }[]
      }
      mygrowth_light_history: {
        Args: { _year: number }
        Returns: {
          keep_count: number
          problem_count: number
          step: string
        }[]
      }
      mygrowth_ll_branch_detail: { Args: { _branch: string }; Returns: boolean }
      mygrowth_ll_branches: {
        Args: { _month: number; _year: number }
        Returns: {
          branch_id: string
          branch_name: string
          detail: boolean
          leader_names: string[]
          own: boolean
          schedule_count: number
        }[]
      }
      mygrowth_ll_can_edit: { Args: { _content: string }; Returns: boolean }
      mygrowth_ll_content_archive: { Args: { _id: string }; Returns: undefined }
      mygrowth_ll_content_list: {
        Args: { _month: number; _year: number }
        Returns: {
          content_type: string
          id: string
          items: Json
          month: number
          title: string
          week: number
          year: number
        }[]
      }
      mygrowth_ll_content_save: {
        Args: {
          _content_type: string
          _id: string
          _items: Json
          _month: number
          _title: string
          _week: number
          _year: number
        }
        Returns: string
      }
      mygrowth_ll_country_visible: {
        Args: { _country: string }
        Returns: boolean
      }
      mygrowth_ll_course_search: {
        Args: { _keyword: string }
        Returns: {
          id: string
          title: string
        }[]
      }
      mygrowth_ll_file_access: { Args: { _file: string }; Returns: Json }
      mygrowth_ll_file_archive: { Args: { _file: string }; Returns: undefined }
      mygrowth_ll_file_reserve: {
        Args: { _bytes: number; _content: string; _filename: string }
        Returns: Json
      }
      mygrowth_ll_guide_list: {
        Args: { _country: string; _month: number; _year: number }
        Returns: {
          common_apply: boolean
          created_at: string
          files: Json
          guide_rows: Json
          id: string
          main_topic: string
          month: number
          monthly_meeting: string
          product: string
          target_country: string
          year: number
        }[]
      }
      mygrowth_ll_guide_rows_valid: { Args: { _rows: Json }; Returns: boolean }
      mygrowth_ll_guide_save: {
        Args: {
          _common: boolean
          _country: string
          _id: string
          _main_topic: string
          _meeting: string
          _month: number
          _product: string
          _rows: Json
          _year: number
        }
        Returns: string
      }
      mygrowth_ll_leader_branch: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      mygrowth_ll_report_feedback_add: {
        Args: { _body: string; _report: string }
        Returns: string
      }
      mygrowth_ll_report_list: {
        Args: { _month: number; _year: number }
        Returns: {
          body: string
          branch_id: string
          branch_name: string
          detail: boolean
          feedback: Json
          id: string
          leader_name: string
          own: boolean
          updated_at: string
        }[]
      }
      mygrowth_ll_report_save: {
        Args: {
          _body: string
          _language: string
          _month: number
          _year: number
        }
        Returns: string
      }
      mygrowth_ll_schedule_cancel: {
        Args: { _date: string }
        Returns: undefined
      }
      mygrowth_ll_schedule_month: {
        Args: { _branch: string; _month: number; _year: number }
        Returns: {
          attendee_count: number
          attendees: Json
          content_id: string
          content_title: string
          kind: string
          note: string
          schedule_date: string
        }[]
      }
      mygrowth_ll_schedule_save: {
        Args: {
          _attendee_ids: string[]
          _content_id: string
          _date: string
          _kind: string
          _note: string
        }
        Returns: string
      }
      mygrowth_ll_staff: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          is_manager: boolean
          user_id: string
        }[]
      }
      mygrowth_ll_viewer_tenant: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      mygrowth_manager_coaching_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          actual_minutes: number
          branch_name: string
          created_at: string
          id: string
          location: string
          original_language: string
          planned_minutes: number
          summary: string
          target_count: number
          title: string
          trainer_name: string
          training_date: string
          training_type: string
        }[]
      }
      mygrowth_manager_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch_id: string
          branch_name: string
          full_name: string
          is_trainer: boolean
          tenant_id: string
          user_id: string
        }[]
      }
      mygrowth_manager_registration_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          assigned_at: string
          assignment_id: string
          branch_id: string
          branch_name: string
          full_name: string
          user_id: string
        }[]
      }
      mygrowth_manager_registration_history: {
        Args: Record<PropertyKey, never>
        Returns: {
          action: string
          actor_name: string
          branch_name: string
          full_name: string
          occurred_at: string
          user_id: string
        }[]
      }
      mygrowth_manager_scope: {
        Args: { _branch: string; _tenant: string }
        Returns: boolean
      }
      mygrowth_material_archive: {
        Args: { _material: string }
        Returns: undefined
      }
      mygrowth_material_branch_member: {
        Args: { _training: string }
        Returns: boolean
      }
      mygrowth_material_issue: { Args: { _material: string }; Returns: string }
      mygrowth_material_list: { Args: { _training: string }; Returns: Json }
      mygrowth_material_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mygrowth_material_redeem: { Args: { _ticket: string }; Returns: Json }
      mygrowth_material_reserve: {
        Args: { _bytes: number; _filename: string; _training: string }
        Returns: Json
      }
      mygrowth_material_scope: { Args: { _training: string }; Returns: boolean }
      mygrowth_my_action_plans: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          branch_name: string
          original_language: string
          plan_id: string
          session_kind: string
          title: string
          training_date: string
          training_id: string
          updated_at: string
        }[]
      }
      mygrowth_notification_visible: {
        Args: { _event: string; _plan: string; _training: string }
        Returns: boolean
      }
      mygrowth_own_course_minutes: {
        Args: { _course: string }
        Returns: number
      }
      mygrowth_owner_read_target: {
        Args: { _training: string }
        Returns: boolean
      }
      mygrowth_plan_locked: { Args: { _plan: string }; Returns: boolean }
      mygrowth_record_coaching_result: {
        Args: {
          _actual_minutes: number
          _branch_id: string
          _feedback: string
          _location: string
          _next_action: string
          _observation: string
          _original_language: string
          _request_id: string
          _target_ids: string[]
          _title: string
          _trainer_id: string
          _training_date: string
        }
        Returns: string
      }
      mygrowth_record_feed: {
        Args: { _from?: string; _to?: string }
        Returns: {
          actual_minutes: number
          branch_name: string
          completion_count: number
          detail: string
          feed_key: string
          occurred_on: string
          planned_minutes: number
          progress: number
          record_type: string
          status: string
          title: string
        }[]
      }
      mygrowth_record_field_coaching: {
        Args: {
          _actual_minutes: number
          _branch_id: string
          _coached_on: string
          _content: string
          _location: string
          _request_id: string
          _result: string
          _started_time: string
          _target_ids: string[]
          _title: string
          _trainer_id: string
        }
        Returns: string
      }
      mygrowth_record_field_coaching_items: {
        Args: {
          _actual_minutes: number
          _branch_id: string
          _coached_on: string
          _content: string
          _items: Json
          _location: string
          _request_id: string
          _result: string
          _started_time: string
          _target_ids: string[]
          _title: string
          _trainer_id: string
        }
        Returns: string
      }
      mygrowth_record_manager_coaching: {
        Args: {
          _actual_minutes: number
          _branch_id: string
          _content: string
          _location: string
          _original_language: string
          _related_material: string
          _request_id: string
          _target_ids: string[]
          _title: string
          _topic: string
          _trainer_id: string
          _training_date: string
        }
        Returns: string
      }
      mygrowth_record_training_result: {
        Args: {
          _actual_minutes: number
          _branch_id: string
          _location: string
          _request_id: string
          _summary: string
          _target_ids: string[]
          _title: string
          _trainer_id: string
          _training_date: string
          _training_type: string
        }
        Returns: string
      }
      mygrowth_record_visit_coaching_result: {
        Args: {
          _actual_minutes: number
          _branch_id: string
          _feedback: string
          _location: string
          _next_action: string
          _observation: string
          _request_id: string
          _target_ids: string[]
          _title: string
          _trainer_id: string
          _training_date: string
        }
        Returns: string
      }
      mygrowth_related_course_options: {
        Args: { _training_id: string }
        Returns: {
          course_id: string
          title: string
        }[]
      }
      mygrowth_related_courses_detail: {
        Args: { _training_id: string }
        Returns: Json
      }
      mygrowth_review_access_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mygrowth_save_action_plan: {
        Args: {
          _body: string
          _original_language: string
          _training_id: string
        }
        Returns: string
      }
      mygrowth_save_followup: {
        Args: {
          _expected_plan_updated_at: string
          _expected_version: number
          _note: string
          _plan_id: string
          _request_id: string
          _status: string
        }
        Returns: number
      }
      mygrowth_save_related_courses: {
        Args: {
          _course_ids: string[]
          _expected_version: number
          _training_id: string
        }
        Returns: number
      }
      mygrowth_save_store_manager: {
        Args: {
          _branch_id: string
          _expected_assigned_at: string
          _expected_branch_id: string
          _user_id: string
        }
        Returns: string
      }
      mygrowth_scoped_action_plans: {
        Args: Record<PropertyKey, never>
        Returns: {
          body: string
          branch_name: string
          employee_name: string
          original_language: string
          plan_id: string
          session_kind: string
          title: string
          training_date: string
          training_id: string
          updated_at: string
        }[]
      }
      mygrowth_screen_capabilities: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mygrowth_session_scope: { Args: { _id: string }; Returns: boolean }
      mygrowth_set_assignment: {
        Args: { _active: boolean; _role: string; _user_id: string }
        Returns: string
      }
      mygrowth_set_hq_visibility: {
        Args: { _enabled: boolean }
        Returns: boolean
      }
      mygrowth_set_trainer_branch: {
        Args: { _active: boolean; _branch_id: string; _user_id: string }
        Returns: string
      }
      mygrowth_staff_academy: { Args: { _employee: string }; Returns: Json }
      mygrowth_staff_detail: {
        Args: { _employee: string; _training: string }
        Returns: Json
      }
      mygrowth_staff_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch_name: string
          full_name: string
          user_id: string
        }[]
      }
      mygrowth_staff_feed: { Args: { _employee: string }; Returns: Json }
      mygrowth_staff_growth_overview: {
        Args: { _from?: string; _to?: string }
        Returns: Json
      }
      mygrowth_staff_record_scope: {
        Args: { _employee: string; _training: string }
        Returns: boolean
      }
      mygrowth_survey_answers_valid: {
        Args: { a: Json; q: Json }
        Returns: boolean
      }
      mygrowth_survey_for_training: {
        Args: { _training: string }
        Returns: Json
      }
      mygrowth_survey_list: { Args: Record<PropertyKey, never>; Returns: Json }
      mygrowth_survey_questions_valid: { Args: { q: Json }; Returns: boolean }
      mygrowth_survey_results: { Args: { _survey: string }; Returns: Json }
      mygrowth_survey_save: {
        Args: {
          _anonymous: boolean
          _description: string
          _id: string
          _questions: Json
          _status: string
          _template: string
          _title: string
          _training: string
        }
        Returns: string
      }
      mygrowth_survey_submit: {
        Args: { _answers: Json; _survey: string }
        Returns: string
      }
      mygrowth_survey_template_copy: { Args: { _id: string }; Returns: string }
      mygrowth_survey_template_list: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      mygrowth_survey_template_save: {
        Args: {
          _description: string
          _id: string
          _questions: Json
          _title: string
        }
        Returns: string
      }
      mygrowth_team_branches: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch_id: string
          branch_name: string
        }[]
      }
      mygrowth_team_summary: {
        Args: { _branch?: string }
        Returns: {
          avg_progress: number
          branch_id: string
          branch_name: string
          can_open: boolean
          courses: number
          courses_completed: number
          field_coaching: number
          followup_needed: number
          full_name: string
          is_senior: boolean
          manager_coaching: number
          offline_attended: number
          offline_targets: number
          plans_needed: number
          plans_written: number
          user_id: string
        }[]
      }
      mygrowth_time_report: {
        Args: { _from: string; _level: string; _to: string }
        Returns: {
          field_minutes: number
          manager_hidden: boolean
          manager_minutes: number
          offline_minutes: number
          online_minutes: number
          people: number
          scope_key: string
          scope_label: string
        }[]
      }
      mygrowth_trainer_branch_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          assigned: boolean
          assigned_at: string
          branch_id: string
          branch_name: string
          full_name: string
          user_id: string
        }[]
      }
      mygrowth_trainer_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch_id: string
          branch_name: string
          full_name: string
          user_id: string
        }[]
      }
      mygrowth_trainer_tenant: {
        Args: { _branch: string; _trainer: string }
        Returns: string
      }
      mygrowth_training_attendees: {
        Args: { _training_id: string }
        Returns: {
          full_name: string
          status: string
          user_id: string
        }[]
      }
      mygrowth_training_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          branch_id: string
          branch_name: string
          full_name: string
          is_trainer: boolean
          tenant_id: string
          user_id: string
        }[]
      }
      mygrowth_training_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          actual_minutes: number
          branch_name: string
          created_at: string
          id: string
          location: string
          planned_minutes: number
          summary: string
          target_count: number
          title: string
          trainer_name: string
          training_date: string
          training_type: string
        }[]
      }
      mygrowth_training_scope: {
        Args: { _branch: string; _tenant: string }
        Returns: boolean
      }
      password_change_has_password: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      record_course_review_completion: {
        Args: { p_course_id: string }
        Returns: number
      }
      restore_data_backup: {
        Args: { p_backup_date: string; p_source_table: string }
        Returns: Json
      }
      run_daily_data_backup: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      sauron_collect_metrics: { Args: { since?: string }; Returns: Json }
      submit_and_grade_assessment: {
        Args: { p_answers: Json; p_attempt_id: string }
        Returns: Json
      }
      sync_course_enrollment_progress: {
        Args: { _course_id: string; _user_id: string }
        Returns: undefined
      }
      trigger_daily_data_backup: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      update_streak: { Args: { p_user_id: string }; Returns: undefined }
      user_can_view_targeted_post: {
        Args: {
          _target_branch_ids: string[]
          _target_countries: string[]
          _target_course_ids: string[]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "teacher" | "student" | "super_admin"
      assignment_status: "draft" | "published" | "closed"
      attendance_status: "present" | "absent" | "late" | "excused"
      content_type:
        | "video"
        | "document"
        | "quiz"
        | "assignment"
        | "live"
        | "media_package"
        | "video_package"
      enrollment_status: "pending" | "approved" | "rejected"
      question_type:
        | "multiple_choice_4"
        | "multiple_choice_5"
        | "short_answer"
        | "essay"
        | "ox"
      submission_status: "submitted" | "graded" | "returned"
      survey_question_type: "multiple_choice" | "text" | "rating"
      video_provider: "youtube" | "vimeo" | "custom" | "upload"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "teacher", "student", "super_admin"],
      assignment_status: ["draft", "published", "closed"],
      attendance_status: ["present", "absent", "late", "excused"],
      content_type: [
        "video",
        "document",
        "quiz",
        "assignment",
        "live",
        "media_package",
        "video_package",
      ],
      enrollment_status: ["pending", "approved", "rejected"],
      question_type: [
        "multiple_choice_4",
        "multiple_choice_5",
        "short_answer",
        "essay",
        "ox",
      ],
      submission_status: ["submitted", "graded", "returned"],
      survey_question_type: ["multiple_choice", "text", "rating"],
      video_provider: ["youtube", "vimeo", "custom", "upload"],
    },
  },
} as const
