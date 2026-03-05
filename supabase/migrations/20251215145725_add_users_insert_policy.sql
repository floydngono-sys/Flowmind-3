/*
  # Add INSERT policy for users table

  1. Changes
    - Add INSERT policy to allow authenticated users to create their own profile
  
  2. Security
    - Users can only insert their own profile (auth.uid() = id)
    - This allows user profiles to be auto-created on first login
*/

DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'users' 
    AND policyname = 'Users can insert own profile'
  ) THEN
    CREATE POLICY "Users can insert own profile"
      ON users FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = id);
  END IF;
END $$;