import { useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export type Subtask = {
  title: string;
  estimated_duration: number;
  order: number;
  priority?: 'high' | 'medium' | 'low';
  micro_instructions?: string;
};

export interface DecompositionResult {
  subtasks: Subtask[];
  totalMinutes: number;
  source: 'ai' | 'fallback' | 'none';
}

interface UseAutoDecompositionState {
  plan: Subtask[] | null;
  loading: boolean;
  error: string;
  source: 'ai' | 'fallback' | 'none';
}

export function useAutoDecomposition() {
  const [state, setState] = useState<UseAutoDecompositionState>({
    plan: null,
    loading: false,
    error: '',
    source: 'none',
  });

  const analyzeGoalComplexity = useCallback((goal: string): 'simple' | 'moderate' | 'complex' => {
    const lowerGoal = goal.toLowerCase();
    const wordCount = goal.split(/\s+/).length;

    const complexKeywords = [
      'research', 'analyze', 'design', 'architecture', 'build', 'develop',
      'implement', 'optimize', 'refactor', 'integrate', 'create',
    ];

    const simpleKeywords = [
      'fix', 'review', 'read', 'organize', 'update', 'edit',
      'list', 'summarize', 'outline',
    ];

    const hasComplexKeywords = complexKeywords.some(kw => lowerGoal.includes(kw));
    const hasSimpleKeywords = simpleKeywords.some(kw => lowerGoal.includes(kw));

    if (hasSimpleKeywords && wordCount < 10) return 'simple';
    if (hasComplexKeywords || wordCount > 20) return 'complex';
    return 'moderate';
  }, []);

  const determineWorkType = useCallback((goal: string): string => {
    const lowerGoal = goal.toLowerCase();

    if (lowerGoal.includes('write') || lowerGoal.includes('draft') || lowerGoal.includes('article') || lowerGoal.includes('essay') || lowerGoal.includes('paper')) {
      return 'writing';
    }
    if (lowerGoal.includes('code') || lowerGoal.includes('build') || lowerGoal.includes('develop') || lowerGoal.includes('implement')) {
      return 'coding';
    }
    if (lowerGoal.includes('study') || lowerGoal.includes('learn') || lowerGoal.includes('understand') || lowerGoal.includes('master')) {
      return 'learning';
    }
    if (lowerGoal.includes('design') || lowerGoal.includes('create') || lowerGoal.includes('compose') || lowerGoal.includes('paint') || lowerGoal.includes('sketch')) {
      return 'design';
    }
    if (lowerGoal.includes('research') || lowerGoal.includes('investigate') || lowerGoal.includes('explore') || lowerGoal.includes('survey')) {
      return 'research';
    }
    if (lowerGoal.includes('plan') || lowerGoal.includes('organize') || lowerGoal.includes('prepare') || lowerGoal.includes('setup')) {
      return 'planning';
    }

    return 'general';
  }, []);

  const generateFallbackPlan = useCallback((goal: string): Subtask[] => {
    const complexity = analyzeGoalComplexity(goal);
    const workType = determineWorkType(goal);

    if (workType === 'writing') {
      const plans: Record<string, Subtask[]> = {
        simple: [
          { title: 'Outline main points', estimated_duration: 10, order: 1, micro_instructions: '1. Brainstorm key ideas and themes 2. List main points in logical order 3. Note supporting details for each point 4. Review outline for completeness' },
          { title: 'Write first draft', estimated_duration: 20, order: 2, micro_instructions: '1. Start writing without worrying about perfection 2. Expand each outlined point into full paragraphs 3. Keep writing momentum and avoid over-editing 4. Aim to get all ideas down on paper' },
          { title: 'Proofread and finalize', estimated_duration: 10, order: 3, micro_instructions: '1. Read through for clarity and flow 2. Check spelling, grammar, and punctuation 3. Ensure tone and style are consistent 4. Make final adjustments and polish' },
        ],
        moderate: [
          { title: 'Research and gather sources', estimated_duration: 15, order: 1, micro_instructions: '1. Search for relevant articles, books, and resources 2. Evaluate source credibility and relevance 3. Take notes on key information 4. Organize sources for easy reference' },
          { title: 'Create detailed outline', estimated_duration: 15, order: 2, micro_instructions: '1. Structure content with introduction, body, and conclusion 2. Break body into logical sections 3. Add supporting points and evidence under each section 4. Review outline for logical flow' },
          { title: 'Draft introduction and body', estimated_duration: 25, order: 3, micro_instructions: '1. Write engaging introduction with clear thesis 2. Develop body paragraphs with supporting evidence 3. Use transitions between paragraphs 4. Cite sources appropriately' },
          { title: 'Draft conclusion', estimated_duration: 15, order: 4, micro_instructions: '1. Summarize main points concisely 2. Restate thesis in new words 3. Provide final thoughts or call to action 4. Ensure conclusion ties everything together' },
          { title: 'Edit and revise', estimated_duration: 15, order: 5, micro_instructions: '1. Check for clarity, coherence, and logical flow 2. Fix grammar, spelling, and punctuation errors 3. Strengthen weak arguments or explanations 4. Trim unnecessary content' },
        ],
        complex: [
          { title: 'Research topic and gather sources', estimated_duration: 20, order: 1, micro_instructions: '1. Conduct comprehensive literature review 2. Gather diverse and credible sources 3. Take detailed notes with proper citations 4. Identify gaps or debates in existing research' },
          { title: 'Organize sources and create outline', estimated_duration: 20, order: 2, micro_instructions: '1. Group sources by theme or argument 2. Create detailed hierarchical outline 3. Map evidence to each section 4. Plan where to use quotes vs. paraphrasing' },
          { title: 'Draft introduction with thesis', estimated_duration: 25, order: 3, micro_instructions: '1. Hook reader with compelling opening 2. Provide context and background 3. Present clear, arguable thesis statement 4. Preview main arguments' },
          { title: 'Draft body section 1', estimated_duration: 25, order: 4, micro_instructions: '1. Present topic sentence for section 2. Develop argument with evidence and analysis 3. Integrate sources smoothly 4. Use transitions between paragraphs' },
          { title: 'Draft body section 2', estimated_duration: 25, order: 5, micro_instructions: '1. Build on previous section logically 2. Present additional evidence and analysis 3. Address counterarguments if relevant 4. Maintain consistent voice and tone' },
          { title: 'Draft conclusion and summary', estimated_duration: 15, order: 6, micro_instructions: '1. Synthesize main arguments effectively 2. Restate thesis with new insight 3. Discuss implications or significance 4. End with memorable closing thought' },
          { title: 'Comprehensive editing and refinement', estimated_duration: 20, order: 7, micro_instructions: '1. Review structure and argument flow 2. Strengthen transitions and coherence 3. Polish language and style 4. Proofread thoroughly for all errors' },
        ],
      };
      return plans[complexity];
    }

    if (workType === 'coding') {
      const plans: Record<string, Subtask[]> = {
        simple: [
          { title: 'Review requirements', estimated_duration: 10, order: 1, micro_instructions: '1. Read all requirements thoroughly 2. Identify key features and constraints 3. Note any unclear points to clarify 4. Create a mental checklist of what needs to be done' },
          { title: 'Write code', estimated_duration: 25, order: 2, micro_instructions: '1. Start with the main function or entry point 2. Implement core logic step by step 3. Add comments for complex sections 4. Follow coding best practices and conventions' },
          { title: 'Test and debug', estimated_duration: 15, order: 3, micro_instructions: '1. Run the code with different inputs 2. Check edge cases and error handling 3. Fix any bugs or issues found 4. Verify all requirements are met' },
        ],
        moderate: [
          { title: 'Review requirements and plan approach', estimated_duration: 15, order: 1, micro_instructions: '1. Read requirements carefully and identify key objectives 2. Break down the problem into smaller components 3. Sketch out the architecture or flow 4. List any dependencies or tools needed' },
          { title: 'Setup project structure', estimated_duration: 15, order: 2, micro_instructions: '1. Create necessary folders and files 2. Initialize version control if needed 3. Set up any configuration files 4. Install required dependencies or libraries' },
          { title: 'Implement core functionality', estimated_duration: 30, order: 3, micro_instructions: '1. Start with the main feature or module 2. Write clean, modular code 3. Add error handling where appropriate 4. Test each piece as you go' },
          { title: 'Write tests', estimated_duration: 20, order: 4, micro_instructions: '1. Identify critical functions to test 2. Write unit tests for each function 3. Include edge cases and error scenarios 4. Run tests and ensure they all pass' },
          { title: 'Debug and refine', estimated_duration: 15, order: 5, micro_instructions: '1. Run the complete program end-to-end 2. Fix any bugs or issues discovered 3. Refactor code for better readability 4. Ensure code follows best practices' },
        ],
        complex: [
          { title: 'Analyze requirements and architecture', estimated_duration: 20, order: 1, micro_instructions: '1. Review all requirements and user stories in detail 2. Identify system components and their relationships 3. Design high-level architecture diagram 4. Document key technical decisions and constraints' },
          { title: 'Design system components', estimated_duration: 25, order: 2, micro_instructions: '1. Break system into logical modules 2. Define interfaces and APIs between components 3. Choose appropriate design patterns 4. Document component responsibilities and data flows' },
          { title: 'Setup development environment', estimated_duration: 15, order: 3, micro_instructions: '1. Install required tools and dependencies 2. Configure build system and project structure 3. Set up version control and branching strategy 4. Initialize testing framework and CI/CD if needed' },
          { title: 'Implement core module', estimated_duration: 30, order: 4, micro_instructions: '1. Start with the most critical module 2. Write clean, well-structured code following SOLID principles 3. Add comprehensive error handling 4. Write inline documentation for complex logic' },
          { title: 'Implement additional modules', estimated_duration: 30, order: 5, micro_instructions: '1. Build remaining modules based on dependencies 2. Ensure proper integration with core module 3. Maintain consistent coding style 4. Add logging for debugging purposes' },
          { title: 'Write comprehensive tests', estimated_duration: 25, order: 6, micro_instructions: '1. Write unit tests for all modules 2. Create integration tests for component interactions 3. Test edge cases and error scenarios 4. Aim for high code coverage' },
          { title: 'Integration testing and debugging', estimated_duration: 20, order: 7, micro_instructions: '1. Test the entire system end-to-end 2. Check all integration points between modules 3. Debug and fix any issues found 4. Verify system meets all requirements' },
          { title: 'Refactor and optimize', estimated_duration: 20, order: 8, micro_instructions: '1. Review code for potential improvements 2. Optimize performance bottlenecks 3. Improve code readability and maintainability 4. Update documentation with final changes' },
        ],
      };
      return plans[complexity];
    }

    if (workType === 'learning') {
      const plans: Record<string, Subtask[]> = {
        simple: [
          { title: 'Review material', estimated_duration: 15, order: 1, micro_instructions: '1. Read or watch the material carefully 2. Highlight or note important points 3. Pause to reflect on difficult concepts 4. Review notes to reinforce learning' },
          { title: 'Practice problems', estimated_duration: 20, order: 2, micro_instructions: '1. Start with easier problems to build confidence 2. Work through each step methodically 3. Check your answers and understand mistakes 4. Try more challenging problems' },
          { title: 'Summarize key concepts', estimated_duration: 10, order: 3, micro_instructions: '1. Write down main ideas in your own words 2. Create flashcards or notes for review 3. Identify connections between concepts 4. Test yourself on key points' },
        ],
        moderate: [
          { title: 'Read and annotate material', estimated_duration: 20, order: 1, micro_instructions: '1. Read actively with pen and paper ready 2. Highlight key terms and definitions 3. Write questions or notes in margins 4. Summarize each section briefly' },
          { title: 'Identify key concepts', estimated_duration: 15, order: 2, micro_instructions: '1. Review annotations and highlights 2. List main concepts and principles 3. Note formulas, rules, or key facts 4. Organize concepts by importance or difficulty' },
          { title: 'Work through examples', estimated_duration: 25, order: 3, micro_instructions: '1. Study provided examples step-by-step 2. Identify what principle each example demonstrates 3. Try to solve examples without looking at solutions 4. Note where you struggled' },
          { title: 'Practice problems', estimated_duration: 25, order: 4, micro_instructions: '1. Solve problems independently 2. Show all work and reasoning 3. Check solutions and identify errors 4. Redo problems you got wrong' },
          { title: 'Create study summary', estimated_duration: 15, order: 5, micro_instructions: '1. Organize notes into clear sections 2. Create summary sheet of key concepts 3. Make flashcards for memorization 4. Note areas needing more review' },
        ],
        complex: [
          { title: 'Research and gather learning materials', estimated_duration: 20, order: 1, micro_instructions: '1. Find textbooks, videos, and resources on topic 2. Evaluate quality and relevance of each resource 3. Download or bookmark materials for access 4. Create a study plan or schedule' },
          { title: 'Read primary material thoroughly', estimated_duration: 25, order: 2, micro_instructions: '1. Read main content carefully without rushing 2. Take detailed notes on key concepts 3. Look up unfamiliar terms or concepts 4. Review and consolidate notes after reading' },
          { title: 'Analyze and extract key concepts', estimated_duration: 20, order: 3, micro_instructions: '1. Identify fundamental principles and theories 2. Create concept maps or diagrams 3. Note relationships between concepts 4. Distinguish core ideas from supporting details' },
          { title: 'Work through complex examples', estimated_duration: 25, order: 4, micro_instructions: '1. Study advanced examples methodically 2. Break down complex problems into steps 3. Identify what makes examples challenging 4. Practice similar problems independently' },
          { title: 'Apply concepts to practice problems', estimated_duration: 25, order: 5, micro_instructions: '1. Solve varied practice problems 2. Apply concepts in different contexts 3. Check work and learn from mistakes 4. Focus on understanding, not just answers' },
          { title: 'Create comprehensive study guide', estimated_duration: 20, order: 6, micro_instructions: '1. Compile all notes and summaries 2. Organize by topic with clear sections 3. Include examples and practice problems 4. Add visual aids like diagrams or charts' },
          { title: 'Review and self-test', estimated_duration: 15, order: 7, micro_instructions: '1. Quiz yourself on key concepts 2. Solve practice problems from memory 3. Identify weak areas needing review 4. Reinforce learning through active recall' },
        ],
      };
      return plans[complexity];
    }

    if (workType === 'design') {
      const plans: Record<string, Subtask[]> = {
        simple: [
          { title: 'Brainstorm ideas and sketches', estimated_duration: 15, order: 1, micro_instructions: '1. List design goals and constraints 2. Sketch multiple quick concepts on paper 3. Explore different styles and approaches 4. Select most promising concept to develop' },
          { title: 'Create design mockup', estimated_duration: 25, order: 2, micro_instructions: '1. Use design tool to create digital version 2. Apply colors, typography, and layout 3. Ensure design meets requirements 4. Add details and polish' },
          { title: 'Review and iterate', estimated_duration: 15, order: 3, micro_instructions: '1. Review design against original goals 2. Get feedback if possible 3. Make necessary adjustments 4. Finalize and prepare deliverables' },
        ],
        moderate: [
          { title: 'Understand requirements and context', estimated_duration: 15, order: 1, micro_instructions: '1. Review project brief and objectives 2. Identify target audience and use cases 3. List constraints like brand guidelines or tech limitations 4. Clarify any unclear requirements' },
          { title: 'Research and gather inspiration', estimated_duration: 20, order: 2, micro_instructions: '1. Look at similar designs and competitors 2. Collect reference images and examples 3. Note design patterns and best practices 4. Organize inspiration into mood board' },
          { title: 'Sketch multiple design concepts', estimated_duration: 20, order: 3, micro_instructions: '1. Sketch 3-5 different concepts quickly 2. Explore various layouts and approaches 3. Focus on overall structure, not details 4. Evaluate concepts against requirements' },
          { title: 'Create digital mockup of chosen concept', estimated_duration: 30, order: 4, micro_instructions: '1. Select best concept to develop 2. Create high-fidelity mockup in design tool 3. Apply colors, fonts, and spacing consistently 4. Add all necessary content and elements' },
          { title: 'Review and refine design', estimated_duration: 15, order: 5, micro_instructions: '1. Check design meets all requirements 2. Ensure consistency and alignment 3. Get stakeholder feedback 4. Make refinements and polish details' },
        ],
        complex: [
          { title: 'Research user needs and context', estimated_duration: 20, order: 1, micro_instructions: '1. Analyze target users and their goals 2. Review user research or create personas 3. Identify key user flows and scenarios 4. Document design requirements and constraints' },
          { title: 'Create design system and guidelines', estimated_duration: 25, order: 2, micro_instructions: '1. Define color palette and typography 2. Create component library of reusable elements 3. Establish spacing and layout grids 4. Document design principles and patterns' },
          { title: 'Sketch and explore multiple concepts', estimated_duration: 25, order: 3, micro_instructions: '1. Generate diverse design directions 2. Sketch key screens or views 3. Explore different interaction patterns 4. Evaluate concepts with team or stakeholders' },
          { title: 'Create high-fidelity mockups', estimated_duration: 30, order: 4, micro_instructions: '1. Design all key screens in detail 2. Apply design system consistently 3. Ensure visual hierarchy and accessibility 4. Create responsive variants if needed' },
          { title: 'Prototype interactions', estimated_duration: 25, order: 5, micro_instructions: '1. Link screens to show user flows 2. Add transitions and micro-interactions 3. Simulate key interactions and states 4. Test prototype for usability issues' },
          { title: 'Test with feedback and iterate', estimated_duration: 20, order: 6, micro_instructions: '1. Conduct usability testing with users 2. Gather feedback from stakeholders 3. Identify pain points and issues 4. Make data-driven design improvements' },
          { title: 'Finalize assets and documentation', estimated_duration: 15, order: 7, micro_instructions: '1. Prepare final design files for handoff 2. Export assets in required formats 3. Write design documentation 4. Share design specs with developers' },
        ],
      };
      return plans[complexity];
    }

    if (workType === 'research') {
      const plans: Record<string, Subtask[]> = {
        simple: [
          { title: 'Find relevant sources', estimated_duration: 15, order: 1, micro_instructions: '1. Search academic databases, Google Scholar, or libraries 2. Use keywords related to your topic 3. Check credibility of sources 4. Bookmark or save promising resources' },
          { title: 'Review and extract key information', estimated_duration: 20, order: 2, micro_instructions: '1. Skim sources to identify relevant sections 2. Read important parts carefully 3. Take notes with proper citations 4. Highlight key facts, data, and arguments' },
          { title: 'Synthesize findings', estimated_duration: 15, order: 3, micro_instructions: '1. Organize notes by theme or topic 2. Identify patterns and connections 3. Write summary of main findings 4. Note any gaps or areas for further research' },
        ],
        moderate: [
          { title: 'Define research scope and questions', estimated_duration: 15, order: 1, micro_instructions: '1. Clarify research objectives and goals 2. Formulate specific research questions 3. Define boundaries and limitations 4. Identify key terms and concepts' },
          { title: 'Find and evaluate sources', estimated_duration: 25, order: 2, micro_instructions: '1. Search multiple databases and resources 2. Assess source credibility and relevance 3. Look for peer-reviewed and authoritative sources 4. Collect diverse perspectives on topic' },
          { title: 'Read and annotate sources', estimated_duration: 25, order: 3, micro_instructions: '1. Read sources actively with annotations 2. Highlight important passages 3. Take detailed notes with citations 4. Note how each source answers research questions' },
          { title: 'Analyze and organize findings', estimated_duration: 20, order: 4, micro_instructions: '1. Group findings by theme or category 2. Create matrix or table to compare sources 3. Identify agreements and disagreements 4. Note strengths and limitations of evidence' },
          { title: 'Summarize conclusions', estimated_duration: 15, order: 5, micro_instructions: '1. Write overview of main findings 2. Answer original research questions 3. Identify implications and significance 4. Note limitations and future research directions' },
        ],
        complex: [
          { title: 'Develop research strategy and scope', estimated_duration: 20, order: 1, micro_instructions: '1. Define comprehensive research framework 2. Identify key research questions and hypotheses 3. Plan search strategy and sources 4. Set inclusion and exclusion criteria' },
          { title: 'Comprehensive literature search', estimated_duration: 25, order: 2, micro_instructions: '1. Search multiple academic databases systematically 2. Use Boolean operators for targeted searches 3. Check reference lists for additional sources 4. Document search strategy and results' },
          { title: 'Evaluate source quality and relevance', estimated_duration: 20, order: 3, micro_instructions: '1. Assess methodology and rigor of each source 2. Check author credentials and publication quality 3. Identify potential biases or limitations 4. Prioritize most relevant and reliable sources' },
          { title: 'Deep analysis of primary sources', estimated_duration: 30, order: 4, micro_instructions: '1. Read primary sources thoroughly 2. Critically analyze arguments and evidence 3. Note methodology, findings, and limitations 4. Take detailed analytical notes' },
          { title: 'Analyze secondary sources', estimated_duration: 25, order: 5, micro_instructions: '1. Review interpretations and syntheses 2. Compare perspectives across sources 3. Identify theoretical frameworks used 4. Note gaps in existing literature' },
          { title: 'Synthesize findings into framework', estimated_duration: 25, order: 6, micro_instructions: '1. Integrate findings across sources 2. Develop coherent theoretical framework 3. Identify patterns, trends, and relationships 4. Create visual models or diagrams if helpful' },
          { title: 'Document methodology and conclusions', estimated_duration: 20, order: 7, micro_instructions: '1. Write detailed research methodology 2. Present findings systematically 3. Discuss implications and significance 4. Identify limitations and future research needs' },
        ],
      };
      return plans[complexity];
    }

    if (workType === 'planning') {
      const plans: Record<string, Subtask[]> = {
        simple: [
          { title: 'Define goals and scope', estimated_duration: 15, order: 1, micro_instructions: '1. Write down what you want to accomplish 2. Set clear boundaries for the project 3. Identify key deliverables 4. Note any constraints or limitations' },
          { title: 'List required tasks', estimated_duration: 15, order: 2, micro_instructions: '1. Brainstorm all tasks needed 2. Group related tasks together 3. Order tasks logically 4. Estimate time for each task' },
          { title: 'Create timeline', estimated_duration: 10, order: 3, micro_instructions: '1. Plot tasks on a calendar 2. Add buffer time for unexpected issues 3. Set milestones and checkpoints 4. Ensure timeline is realistic' },
        ],
        moderate: [
          { title: 'Define objectives and success metrics', estimated_duration: 15, order: 1, micro_instructions: '1. Write SMART goals (Specific, Measurable, Achievable, Relevant, Time-bound) 2. Define what success looks like 3. Identify key metrics to track 4. Get stakeholder alignment' },
          { title: 'Identify all required steps', estimated_duration: 20, order: 2, micro_instructions: '1. Break project into phases or milestones 2. List all tasks within each phase 3. Note dependencies between tasks 4. Identify prerequisites and requirements' },
          { title: 'Create detailed timeline', estimated_duration: 20, order: 3, micro_instructions: '1. Assign durations to each task 2. Map dependencies and sequence 3. Add milestones and deadlines 4. Include buffer time for risks' },
          { title: 'Allocate resources and assign ownership', estimated_duration: 15, order: 4, micro_instructions: '1. Identify resources needed (people, budget, tools) 2. Assign tasks to team members 3. Ensure workload is balanced 4. Get commitments from assignees' },
          { title: 'Document plan and share', estimated_duration: 10, order: 5, micro_instructions: '1. Create formal plan document 2. Include goals, timeline, and responsibilities 3. Share with all stakeholders 4. Get feedback and approval' },
        ],
        complex: [
          { title: 'Analyze requirements and stakeholders', estimated_duration: 20, order: 1, micro_instructions: '1. Gather all requirements from stakeholders 2. Identify key decision-makers and influencers 3. Understand constraints and priorities 4. Document assumptions and dependencies' },
          { title: 'Define scope and success criteria', estimated_duration: 20, order: 2, micro_instructions: '1. Write detailed scope statement 2. Define in-scope and out-of-scope items 3. Establish measurable success criteria 4. Set quality standards and acceptance criteria' },
          { title: 'Decompose into workstreams', estimated_duration: 20, order: 3, micro_instructions: '1. Break project into major components 2. Create work breakdown structure 3. Define deliverables for each workstream 4. Identify interdependencies between streams' },
          { title: 'Create detailed task list with dependencies', estimated_duration: 25, order: 4, micro_instructions: '1. List all tasks within each workstream 2. Define task dependencies and sequence 3. Identify critical path 4. Note resource requirements for each task' },
          { title: 'Develop realistic timeline', estimated_duration: 20, order: 5, micro_instructions: '1. Estimate task durations with team input 2. Build schedule with dependencies 3. Add contingency buffers 4. Set milestones and phase gates' },
          { title: 'Identify risks and mitigation', estimated_duration: 15, order: 6, micro_instructions: '1. Brainstorm potential risks and issues 2. Assess probability and impact 3. Develop mitigation strategies 4. Assign risk owners and monitor' },
          { title: 'Finalize plan and get approval', estimated_duration: 15, order: 7, micro_instructions: '1. Compile comprehensive plan document 2. Review with team and stakeholders 3. Incorporate feedback 4. Get formal sign-off to proceed' },
        ],
      };
      return plans[complexity];
    }

    const genericPlans: Record<string, Subtask[]> = {
      simple: [
        { title: 'Define what success looks like', estimated_duration: 10, order: 1, micro_instructions: '1. Clarify your goal and desired outcome 2. List criteria for completion 3. Note any constraints or requirements 4. Write down key deliverables' },
        { title: 'Work on main goal', estimated_duration: 25, order: 2, micro_instructions: '1. Start with the most important part 2. Work steadily and focus on progress 3. Take notes on any issues 4. Adjust approach as needed' },
        { title: 'Review and finalize', estimated_duration: 10, order: 3, micro_instructions: '1. Check work against success criteria 2. Make any necessary improvements 3. Ensure everything is complete 4. Prepare final deliverables' },
      ],
      moderate: [
        { title: 'Plan approach and gather resources', estimated_duration: 15, order: 1, micro_instructions: '1. Break down the goal into steps 2. Identify what you need to succeed 3. Gather tools, information, or materials 4. Create a rough timeline' },
        { title: 'Work on first section', estimated_duration: 25, order: 2, micro_instructions: '1. Focus on the first major component 2. Follow your plan but stay flexible 3. Document progress and decisions 4. Complete this section fully' },
        { title: 'Work on second section', estimated_duration: 25, order: 3, micro_instructions: '1. Move to the next major component 2. Build on what you completed earlier 3. Maintain quality and consistency 4. Check alignment with goals' },
        { title: 'Review and refine', estimated_duration: 15, order: 4, micro_instructions: '1. Review all completed work 2. Check for errors or improvements 3. Ensure everything meets requirements 4. Polish and finalize deliverables' },
      ],
      complex: [
        { title: 'Research and planning phase', estimated_duration: 20, order: 1, micro_instructions: '1. Research requirements and best practices 2. Analyze what needs to be done 3. Create detailed plan with milestones 4. Identify potential challenges' },
        { title: 'Setup and preparation', estimated_duration: 15, order: 2, micro_instructions: '1. Set up workspace and tools 2. Gather all necessary resources 3. Create project structure or framework 4. Prepare supporting materials' },
        { title: 'Execute first major section', estimated_duration: 25, order: 3, micro_instructions: '1. Work on highest-priority component 2. Follow established plan and standards 3. Document decisions and progress 4. Complete section thoroughly' },
        { title: 'Execute second major section', estimated_duration: 25, order: 4, micro_instructions: '1. Continue with next priority component 2. Maintain consistency with first section 3. Address any new challenges 4. Keep quality high throughout' },
        { title: 'Execute third major section', estimated_duration: 25, order: 5, micro_instructions: '1. Complete remaining core components 2. Ensure all pieces work together 3. Fill any gaps in the work 4. Maintain focus on quality' },
        { title: 'Integration and testing', estimated_duration: 20, order: 6, micro_instructions: '1. Bring all sections together 2. Test that everything works as intended 3. Fix any issues or conflicts 4. Verify all requirements are met' },
        { title: 'Final review and refinement', estimated_duration: 15, order: 7, micro_instructions: '1. Thoroughly review complete work 2. Make final improvements and polish 3. Verify quality standards are met 4. Prepare final deliverables and documentation' },
      ],
    };

    return genericPlans[complexity];
  }, [analyzeGoalComplexity, determineWorkType]);

  const generatePlan = useCallback(
    async (goal: string, deadline?: string): Promise<DecompositionResult> => {
      if (!goal.trim()) {
        setState(prev => ({
          ...prev,
          error: 'Please enter a goal',
        }));
        throw new Error('Goal is required');
      }

      setState(prev => ({
        ...prev,
        loading: true,
        error: '',
      }));

      try {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const response = await fetch(`${supabaseUrl}/functions/v1/generate-plan`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
          },
          body: JSON.stringify({
            goal,
            deadline: deadline || null,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error((errorData as any).error || 'AI plan generation failed');
        }

        const data = await response.json();

        if (data.error) {
          throw new Error(data.error);
        }

        const subtasks = data.subtasks as Subtask[];
        const totalMinutes = subtasks.reduce((sum: number, t: Subtask) => sum + t.estimated_duration, 0);

        setState(prev => ({
          ...prev,
          plan: subtasks,
          source: 'ai',
          loading: false,
        }));

        return { subtasks, totalMinutes, source: 'ai' };
      } catch (err) {
        console.error('Error generating plan:', err);
        const fallbackPlan = generateFallbackPlan(goal);
        const totalMinutes = fallbackPlan.reduce((sum, t) => sum + t.estimated_duration, 0);

        setState(prev => ({
          ...prev,
          plan: fallbackPlan,
          source: 'fallback',
          loading: false,
          error: err instanceof Error ? err.message : 'Using offline fallback plan',
        }));

        return { subtasks: fallbackPlan, totalMinutes, source: 'fallback' };
      }
    },
    [generateFallbackPlan]
  );

  const updateSubtask = useCallback((index: number, updates: Partial<Subtask>) => {
    setState(prev => {
      if (!prev.plan) return prev;

      const updated = [...prev.plan];
      updated[index] = { ...updated[index], ...updates };

      return { ...prev, plan: updated };
    });
  }, []);

  const addSubtask = useCallback((title: string, estimated_duration: number, priority: 'high' | 'medium' | 'low' = 'medium', micro_instructions?: string) => {
    setState(prev => {
      if (!prev.plan) return prev;

      const newOrder = Math.max(...prev.plan.map(t => t.order), 0) + 1;
      const newSubtask: Subtask = {
        title,
        estimated_duration,
        order: newOrder,
        priority,
        micro_instructions: micro_instructions || undefined,
      };

      return { ...prev, plan: [...prev.plan, newSubtask] };
    });
  }, []);

  const removeSubtask = useCallback((index: number) => {
    setState(prev => {
      if (!prev.plan) return prev;

      const updated = prev.plan.filter((_, i) => i !== index);
      return { ...prev, plan: updated.length > 0 ? updated : null };
    });
  }, []);

  const resetPlan = useCallback(() => {
    setState({
      plan: null,
      loading: false,
      error: '',
      source: 'none',
    });
  }, []);

  const saveTemplate = useCallback(
    async (name: string, description?: string) => {
      if (!state.plan) throw new Error('No plan to save');

      const { error } = await supabase.from('decomposition_templates').insert({
        name,
        description: description || null,
        subtasks_json: state.plan,
      });

      if (error) throw error;
    },
    [state.plan]
  );

  const loadTemplate = useCallback((subtasks: Subtask[]) => {
    setState(prev => ({
      ...prev,
      plan: subtasks,
      source: 'fallback',
    }));
  }, []);

  return {
    plan: state.plan,
    loading: state.loading,
    error: state.error,
    source: state.source,
    generatePlan,
    updateSubtask,
    addSubtask,
    removeSubtask,
    resetPlan,
    saveTemplate,
    loadTemplate,
    totalMinutes: state.plan ? state.plan.reduce((sum, t) => sum + t.estimated_duration, 0) : 0,
  };
}
