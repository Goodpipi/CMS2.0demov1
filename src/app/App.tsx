import { creationRecord, planPoster, resultRecord } from '@/lib/posterTask';
import { readDocument, removeDocument, restorePosterPreviews } from '@/lib/posterFiles';
import { createPosterUploads, messageAttachments } from '@/lib/posterUploads';
import { PosterDraftAttachments, SentPosterAttachments } from '@/app/components/PosterAttachments';
import { ComposerShell } from '@/app/components/ComposerShell';
import { NextStepButton } from '@/app/components/NextStepButton';
import { useState, useRef, useEffect, useCallback, useMemo, useSyncExternalStore, Fragment, lazy, Suspense, type CSSProperties } from 'react';
import { DeferredScreen } from '@/app/components/DeferredScreen';
import { createPortal } from 'react-dom';
import * as Tabs from '@radix-ui/react-tabs';
import * as api from '@/lib/api';
import { PosterActivity } from '@/app/components/PosterActivity';
import { PosterConnection } from '@/app/components/PosterConnection';
import { PosterModelPicker } from '@/app/components/PosterModelPicker';
import { posterChoice } from '@/lib/posterChoice';
import { DEFAULT_MODEL, LEGACY_MODEL, POSTER_GENERATION_TIMEOUT_MS, type PosterModelId } from '../../shared/posterModels.js';
import { PosterOfflineError, askPosterAssistant, cleanImageName, isHostedPosterPage, makePosterRequest, edit_image, generate_image, readPosterConfig, savePosterFile, posterTitle,
  safeChat, posterTaskTitle, type PosterConfig, type PosterDecision } from '@/lib/livePoster';
import {
  isDemoMode,
  loadDemoScenario,
  type DemoScenario,
} from '@/lib/demoMode';
import {
  ACADEMIC_DEMO_BUTTONS,
  ACADEMIC_DEMO_TEXT,
  HCP_PPT_DEMO_BUTTONS,
  HCP_PPT_DEMO_TEXT,
  HCP_PPT_OUTLINE_01,
  HCP_PPT_RESULT_01,
  PATIENT_EDUCATION_VIDEO_SCRIPT_01,
  PATIENT_VIDEO_DEMO_BUTTONS,
  PATIENT_VIDEO_DEMO_TEXT,
  getPatientEducationVideoVersion,
  getAcademicDemoImage,
  type DemoScriptStep,
} from '@/lib/demoScenarioFlow';
import type {
  TopicItem,
  CopyItem,
  TeamContentType,
  TeamResult,
  VideoResult,
  VideoRenderVersion,
  PptResult,
  PptOutline,
  PptOutlineGenSnapshot,
  ArticleOutline,
  PptSlide,
  PptDesignVersion,
  GeneratedImageMeta,
  ContentBrief,
} from '@/types/content';
import {
  applyTabForModificationTarget,
  createMockModificationTasks,
  prunePageTasksThrough,
  pruneAssetTasksThrough,
  formatModificationTaskTime,
  isPptDesignModificationTask,
  isVisualModificationTask,
  MODIFICATION_TASK_STATUS_LABEL,
  type ModificationTask,
  type ModificationTaskFilter,
} from '@/lib/modificationTasks';
import { useSpeechRecognition } from '@/lib/useSpeechRecognition';
import {
  searchLiteratureMock,
  buildLiteratureFullText,
  type LiteratureArticle,
} from '@/lib/literatureMocks';
import { citedLibraryItemIds, resolveOutlineCitations } from '@/lib/literatureCite';
import { TaskCitationContext } from '@/lib/taskCitationContext';
import { outlineFromProposal, proposalReferenceMaterials, regenerateWithPageSources } from '@/lib/briefDeck';
import {
  MOCK_KV_VERSIONS,
  MOCK_MOBILE_VERSIONS,
  MOCK_POSTER_VERSIONS,
  createMockVisualTasks,
  isAdaptPosterMobileIntent,
  isEditConferencePosterIntent,
  isEditKeyVisualIntent,
  isGenerateConferencePosterIntent,
  isGenerateKeyVisualIntent,
  type VisualAssetKey,
} from '@/lib/imageMocks';
import {
  TOPIC_INSIGHT_MOCK_REPORT,
  isTopicInsightGenerateIntent,
  ensureTopicInsightHtml,
  htmlToPlainText,
} from '@/lib/topicInsightMocks';
import { applyElementAiToSvg } from '@/lib/elementAiEdit';
import { SelectableSvgPreview, type SelectableSvgPreviewHandle, type SelectableSvgSelection } from '@/app/components/SelectableSvgPreview';
import {
  ImagePreviewZoomControls,
  ImagePreviewZoomViewport,
  useImagePreviewZoom,
} from '@/app/components/ImagePreviewZoom';
import {
  buildTeamReviewPayload,
  TEAM_CONTENT_LABELS,
  teamReviewSupported,
} from '@/app/components/teamReviewUtils';
import { buildVideoPosterDataUrl } from '@/app/components/videoUtils';
import { inlineSvgImages, parseSvgFromDataUrl, svgToDataUrl, EDITOR_FONT_FAMILIES } from '@/app/components/svgEditorUtils';
import { getLang, subscribeLang, translateUi, type Lang } from '@/lib/i18n';
import {
  generationCommandFor,
  generationLangLabel,
  outlineForGeneration,
  parseGenerationLangIntent,
  slidesWithNotesLang,
  stageForActiveTab,
  type GenerationStage,
} from '@/lib/generationLang';
import {
  buildLongImageDataUrl,
  downloadPreviewImage,
  exportImageAsPsd,
  exportLongImageAsPng,
  exportLongImageAsPptx,
} from '@/app/components/longImageUtils';
import { PptSlideInspector, type PptInspectorMode } from '@/app/components/PptSlideInspector';
import { VeevaSubmissionPanel } from '@/app/components/VeevaSubmissionPanel';
import { WorkbenchDialog } from '@/app/components/WorkbenchDialog';
import { PptTemplatePickerModal } from '@/app/components/PptTemplatePickerModal';
import { VersionFisheyeTimeline } from '@/app/components/VersionFisheyeTimeline';
import type { VersionMenuItem } from '@/app/components/VersionMenu';
import { PptPreviewToolbar } from '@/app/components/PptPreviewToolbar';
import {
  BriefUploadButton,
  ContentBriefPanel,
  type DeckCreateMode,
} from '@/app/components/ContentBriefPanel';
import { StorylinePanel } from '@/app/components/StorylinePanel';
import { localizeStoryline, storylineMockForLang } from '@/lib/storylineMock';
import { attachStorylinePointsToOutline } from '@/lib/storylineOutline';
import {
  complianceHitsForSlide,
  complianceHitsInText,
  withPromoPageComplianceSamples,
} from '@/lib/storylineCompliance';
import { AddMeetingSessionModal } from '@/app/components/AddMeetingSessionModal';
import {
  MeetingKvPanel,
  MeetingSessionsPanel,
  MeetingTaskProposalPanel,
  MeetingTemplateBriefPanel,
  MeetingTemplatesPanel,
  MeetingProductList,
  MeetingWelcomePanel,
} from '@/app/components/MeetingMaterialsPanels';
import {
  PosterPlanBPanel,
  PosterPlanBKvBriefPanel,
  PosterPlanBKvGallery,
  PosterProductList,
} from '@/app/components/PosterPlanBPanel';
import {
  POSTER_PRODUCT_DRAG,
  PosterStudioCenter,
  PosterStudioIoList,
  PosterStudioTabs,
  placeDroppedPosterProduct,
  type PosterResizeTarget,
  type PosterWorkspaceActions,
} from '@/app/components/PosterStudioWorkbench';
import { expansionSize } from '@/app/components/PosterExpandPreview';
import type { AiVideoStudioApi } from '@/app/components/AiVideoStudio';
import {
  findShotDef,
  emptyVideoStudio,
  isVideoStudioTab,
  matchVideoStudioCommand,
  reduceVideoStudio,
  toVideoResult,
  type VideoStudioAction,
  type VideoStudioState,
} from '@/lib/videoStudioMocks';
import {
  AI_VIDEO_CLIPS,
  placeClips,
  replyForVideoStudio,
  type AiVideoClip,
  type AiVideoFocus,
} from '@/lib/aiVideoStudio';
import { AiVideoAssetRail } from '@/app/components/AiVideoAssetRail';
import {
  MEETING_POSTER_TEMPLATE_URL,
  MEETING_PPT_TEMPLATE_SLIDES,
  buildSessionPosterDataUrl,
  buildSessionPptSlides,
  currentMeetingSession,
  emptyMeetingTaskProposal,
  emptyMeetingMaterials,
  isAddMeetingSessionIntent,
  isFillMeetingInfoIntent,
  isGenerateMeetingTemplatesIntent,
  isGenerateSessionPosterIntent,
  isGenerateSessionPptIntent,
  isUploadMeetingInfoIntent,
  isViewAllSessionsIntent,
  isViewMeetingTemplatesIntent,
  meetingInfoForSession,
  meetingSessionChips,
  parseViewSessionIntent,
  type MeetingMaterialsState,
  type MeetingSession,
  type MeetingSessionInfo,
  type MeetingTaskProposal,
  type MeetingUpdateReason,
} from '@/lib/meetingMaterialsMocks';
import {
  buildPosterPlanBDataUrl,
  emptyPosterPlanB,
  POSTER_PLAN_B_KV_MOCKS,
  newPosterPlanBDraft,
  posterPlanBIsDraft,
  posterPlanBPhase,
  posterPlanBTitle,
  syncPosterPlanBForm,
  type PosterPlanBState,
} from '@/lib/posterPlanBMocks';
import {
  emptyPosterPlanC,
  type PosterPlanCState,
} from '@/lib/posterPlanCMocks';
import {
  BUILTIN_POSTER_SKILL,
  createPosterProducts,
  emptyImageStudio,
  normalizeImageStudio,
  nextPosterPlacementNear,
  nextPosterTitle,
  posterSizeIdFromText,
  posterSizePreset,
  posterExactDimensions,
  posterBrandPlacement,
  type PosterMockOperation,
  type PosterExpansion,
  type PosterPlacementBounds,
  type ImageStudioInput,
  posterTitleStem,
  imageProductSvg,
  POSTER_MOCK_ASSETS,
  type ImageStudioProduct,
  type ImageStudioQueueItem,
  type ImageStudioState,
  type ImageStudioTurnSnapshot,
} from '@/lib/imageStudioMocks';
import { POSTER_TASK_PRODUCTS, posterBrandGuideline } from '@/lib/posterBrandGuidelines';
import { PosterBrandAssetPickerDialog, PosterBrandElementChips, PosterBrandGuidelinesDialog } from '@/app/components/PosterBrandDialogs';
import { loadPersonalSkills } from '@/lib/personalSkills';
import {
  emptyContentBrief,
  formatContentBriefText,
  generateContentBrief,
  isGenerateBriefIntent,
  missingRequiredBriefLabels,
  normalizeContentBrief,
  literatureQueryFromBrief,
  outlineCommandFromEvidenceFormat,
  hiddenEvidenceBriefFields,
} from '@/lib/contentBrief';
import { PROMO_SCENARIOS, promoScenarioBrief } from '@/lib/promoScenarios';
import {
  pptTemplateIdFromTitle,
  applyPptTemplateImages,
  BLANK_PPT_TEMPLATE,
  catalogPptTemplates,
  isBlankPptTemplate,
  recommendPptTemplates,
  type PptBuiltinTemplate,
} from '@/app/components/pptTemplates';
import {
  BLANK_IMAGE_TEMPLATE,
  catalogImageTemplates,
  getImageTemplate,
  getImageTemplatesByIds,
  isBlankImageTemplate,
  recommendImageTemplates,
  type ImageBuiltinTemplate,
} from '@/app/components/imageTemplates';
import { ImageTemplatePickerModal } from '@/app/components/ImageTemplatePickerModal';
import type { PickedMaterial } from '@/app/components/MaterialPickerModal';
import { LiteraturePickerModal } from '@/app/components/LiteraturePickerModal';
import {
  LiteratureRecommendBody,
  LiteratureRecommendModal,
} from '@/app/components/literatureUi';
import { ContentFlowNav } from '@/app/components/ContentFlowNav';
import {
  briefFromConversation,
  composerConfirmedSteps,
  composerMaterialCategory,
  COMPOSER_INTAKE_HINT,
  COMPOSER_INTAKE_PENDING,
  COMPOSER_INTAKE_REMINDER,
  parseComposerConfirmation,
  UNCLASSIFIED_CATEGORY,
  UNCATEGORIZED_CATEGORY,
  isUncategorizedGuardedCommand,
} from '@/lib/composerIntake';
import {
  flowEntryFromSource,
  flowEntryFromTab,
  buildContentFlowSteps,
  initialWorkspaceFlowEntry,
  inferFlowEntryFromTabs,
  nextLockedFlowEntry,
  omitsBriefLiterature,
  omitsLiteratureRecommend,
  omitsStoryline,
  isLongImageFormat,
  skippedFlowMessage,
  omitsTopicInsight,
  type ContentFlowEntry,
  type ContentFlowProgress,
  type ContentFlowStep,
} from '@/lib/contentFlow';
import { MaterialDetailModal } from '@/app/components/MaterialDetailModal';
import { MaterialContentPreview } from '@/app/components/MaterialContentPreview';
import { ContextMaterialsPanel, taskMaterialVariant, taskCategoryMaterials } from '@/app/components/ContextMaterialsPanel';
import { WorkspaceContextResize, WorkspacePaneSplit, workspacePaneColumns } from '@/app/components/WorkspacePaneSplit';
import { LanguageToggle } from '@/app/components/LanguageToggle';
import { CreationMethodModal } from '@/app/components/CreationMethodModal';
import type { LibraryItem } from '@/types/library';
import { materialAttachmentPill, isMaterialUsable } from '@/lib/libraryUtils';
import { assignCopyTopicTitles, ensureCopyCount, groupCopiesByTopic } from '@/lib/copyUtils';
import { groupImagesByCopy } from '@/lib/imageUtils';
import { buildPreviewFieldsFromTitle, MATERIAL_FILE_ACCEPT, readFileForPreview, readLocalMaterial } from '@/lib/materialContent';
import {
  normalizeOutline,
  outlinePageCount,
  parseAudience,
  parseScenario,
  slideToPreviewUrl,
  designFromOutline,
  ensureSlideSpeakerNotes,
  insertCenteredImageIntoSlide,
  createBlankPptSlide,
  captureOutlineGenSnapshot,
  diffOutlineAgainstSnapshot,
  mergePartialPptFromOutline,
  stampSlidesWithOutlinePageIds,
} from '@/app/components/pptUtils';
import { RoleSwitcher } from '@/app/components/RoleSwitcher';
import { PosterLayerEditor } from '@/app/components/PosterLayerEditor';
import { PersonalFavorites, PosterFavoritePicker } from '@/app/components/PersonalFavorites';
import { presentationCover, presentationText } from '@/lib/presentationCover';
import { addPosterFavorite, readFavorites, removeFavorite, saveFavorite, posterFavoriteBrand } from '@/lib/personalFavoriteStore';
import { exportPosters } from '@/lib/posterBitmap';
import { cutoutPoster } from '@/lib/posterMatte';
import { UserAccountMenu } from '@/app/components/UserAccountMenu';
import { LoginScreen } from '@/app/components/LoginScreen';
import { loadContentBrand, saveContentBrand, type ContentBrand } from '@/lib/brands';
import {
  ACCOUNT_PROFILES,
  addTokenUsage,
  isSignedIn,
  setSignedIn,
} from '@/lib/userAccount';
import { BrandLogo } from '@/app/components/BrandLogo';
import '@/styles/reviewer-header.css';
import { ReviewerHome } from '@/app/components/ReviewerHome';
import { CopyRevisionDisplay } from '@/app/components/CopyRevisionDisplay';
import { OpsImageReviewPanel } from '@/app/components/OpsImageReviewPanel';
import { alignImageReviewArrays } from '@/lib/imageReviewUtils';
import { parseFigmaCaptureId } from '@/lib/figmaCapture';
import { ReviewerVisualPanel } from '@/app/components/ReviewerVisualPanel';
import { RichTextEditor } from '@/app/components/RichTextEditor';
import { ScriptEditor } from '@/app/components/ScriptEditor';
import { exportPlainTextAsDocx } from '@/app/components/docxUtils';
import { loadUserRole, saveUserRole, isReviewerRole } from '@/lib/userRole';
import {
  loadReviewTasks,
  upsertReviewTask,
  getReviewTask,
  tasksForRole,
  collectTaskStatusLabel,
  updateTaskStatus,
  seedReviewTasksIfEmpty,
  reviewerTabsForContentType,
  isPptOutlineReviewTask,
  isCommentableContentType,
  reviewCommentScopeLabel,
  mergeSessionCopyRevisions,
  sessionCopyRevisionBase,
  propagateCopyRevisionsToSession,
  saveReviewTasks,
} from '@/lib/reviewTasks';
import { createCopyRevision, downloadDataUrl, latestCopyText, saveCopyRevisionMerged, normalizeCopyRevisions } from '@/lib/copyRevisionUtils';
import {
  HOT_INSIGHT_CATEGORY,
  TOPIC_INSIGHT_BRANCH_CHIPS,
  buildHotInsightReport,
  buildTopicRecommendations,
  downloadInsightReport,
  getTaskHotInsightMaterials,
  getTaskMaterials,
  isTopicInsightAgentIntent,
  recommendationsToTopicItems,
  reportTopicsToTopicItems,
  type HotInsightReport,
  type TopicRecommendationItem,
} from '@/lib/topicInsightAgent';
import { HotInsightReportPanel, TopicRecommendationPanel } from '@/app/components/TopicInsightPanels';
import type { UserRole, ReviewTask, PptReviewComment } from '@/types/review';
import { ROLE_PROFILES } from '@/types/review';
import type { CopyRevision, ImageReviewStatus } from '@/types/review';
import {
  detectHomeIntent,
  getEntryWelcome,
  getHomeInputGuidance,
  isPptEntryIntent,
  isVisualEntryIntent,
  shouldPreferVisualFlow,
  type HomeEntryContext,
  type HomeEntryIntent,
  promoPptWelcome,
  type HomeEntrySource,
  type ProductFormat,
} from '@/app/components/homeGuide';
import {
  analyzeBrief,
  getMissingForPpt,
  guideImagesPerCopy,
  guideMissingFields,
  guideFlexibleWorkflow,
  guidePptDirectDone,
  guidePptPath,
  isPptDirectPath,
  isPptOutlinePath,
  isStartAction,
  isInsightQuickAction,
  parseImagesPerCopy,
  parseScenarioExplicit,
} from '@/app/components/conversationGuide';
import { ConfirmModal } from '@/app/components/ConfirmModal';
import { outlineHasInsufficientEvidence } from '@/lib/outlineEvidence';
import { SparkleField } from '@/app/components/shell/SparkleField';
import {
  HOME_FORMAT_FILTERS,
  HOME_SCENE_FILTERS,
  HomePromoLayout,
  type HomeFormatFilter,
  type HomeSceneFilter,
} from '@/app/components/HomePromoLayout';
import { cn } from '@/app/components/ui/utils';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Bookmark,
  FolderOpen,
  FilePenLine,
  Image as ImageIcon,
  ImagePlus,
  Eraser,
  MessageSquare,
  Mic,
  Paintbrush,
  Paperclip,
  Plus,
  Presentation,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  PersonalKbSearchUploadModal,
  type PersonalKbCmsItem,
} from '@/app/components/PersonalKbSearchUploadModal';
import { validateKnowledgeFile } from '@/lib/libraryUpload';
import { brandKbItemToPptSlide } from '@/lib/brandKnowledgeMocks';
import { localizeVersionSpeakerNotes, xareltoAfSlide3Green } from '@/lib/xareltoPptMock';
import { ProductPickerModal } from '@/app/components/ProductPickerModal';
import { BAYER_WH_PRODUCTS, type TaskProduct } from '@/lib/products';
import {
  BRIEF_SCENE_OTHER,
  briefFromTemplate,
  composeTemplateText,
  findPromptTemplate,
  resolveTemplateLaunch,
  type HomeTemplateSubmit,
} from '@/lib/homePromptTemplates';
import { briefFromScenarioPreset } from '@/lib/briefScenarioPresets';
import { loadAllProjects } from '@/lib/chatProjects';

import {
  WORKSPACE_MOCK_IMAGE,
  WORKSPACE_MOCK_PPT,
  WORKSPACE_MOCK_PPT_EN,
  WORKSPACE_MOCK_PPT_OUTLINE,
  WORKSPACE_MOCK_PPT_OUTLINE_EN,
  pptOutlineForLang,
  WORKSPACE_MOCK_PPT_RESTYLED,
  WORKSPACE_MOCK_PPT_RESTYLED_EN,
  WORKSPACE_MOCK_ARTICLE_OUTLINE,
  WORKSPACE_MOCK_LONG_IMAGE_OUTLINE,
  normalizeLongImageOutline,
  WORKSPACE_MOCK_RICH_TEXT,
  isGenerateScriptIntent,
  buildMockScriptSummary,
} from '@/lib/workspaceMocks';
import {
  DEFAULT_SESSION_TITLE,
  DEMO_SESSION_ID,
  deleteSession,
  deriveSessionSubtitle,
  fallbackSessionTitle,
  getSession,
  ensureStorylineDemoSession,
  loadAllSessions,
  saveSession,
  seedSessionsIfEmpty,
  sessionEntryLabel,
  sessionStageLabel,
} from '@/lib/chatSessions';
import {
  STORYLINE_DEMO_MATERIAL_ID,
  STORYLINE_DEMO_PROJECT_MATERIAL_ID,
  STORYLINE_DEMO_SESSION_ID,
  storylineDemoMaterialText,
  storylineDemoProjectMaterialText,
} from '@/lib/storylineDemoSession';
import type {
  ChatMessage as Message,
  ChatSession,
  PosterActivityStep,
  SessionAppState as AppState,
  TabKey,
} from '@/types/session';

const WorkspaceSurface = lazy(() => import('@/app/components/WorkspaceSurface'));
const AssetLibraryPage = lazy(() => import('@/app/components/AssetLibraryPage').then(m => ({ default: m.AssetLibraryPage })));
const PersonalSkillsPage = lazy(() =>
  import('@/app/components/PersonalSkillsPage').then((m) => ({ default: m.PersonalSkillsPage }))
);
const MaterialPickerModal = lazy(() => import('@/app/components/MaterialPickerModal').then(m => ({ default: m.MaterialPickerModal })));
const loadBrandKnowledge = () => import('@/app/components/BrandKnowledgePage');
const BrandKnowledgePage = lazy(() => loadBrandKnowledge().then(m => ({ default: m.BrandKnowledgePage })));
const StockSlidePickerModal = lazy(() => loadBrandKnowledge().then(m => ({ default: m.StockSlidePickerModal })));
const loadPptOutline = () => import('@/app/components/PptOutlineEditor');
const TaskStatusFilter = lazy(() => import('@/app/components/TaskStatusFilter').then(m => ({ default: m.TaskStatusFilter })));
const PptOutlineEditor = lazy(() => loadPptOutline().then(m => ({ default: m.PptOutlineEditor })));
const PptOutlineGenerateFooter = lazy(() => loadPptOutline().then(m => ({ default: m.PptOutlineGenerateFooter })));
const VisualEditor = lazy(() => import('@/app/components/VisualEditor').then(m => ({ default: m.VisualEditor })));
const ArticleOutlineEditor = lazy(() => import('@/app/components/ArticleOutlineEditor').then(m => ({ default: m.ArticleOutlineEditor })));
const AiVideoStudio = lazy(() => import('@/app/components/AiVideoStudio').then(m => ({ default: m.AiVideoStudio })));

const cats = ['热点洞察', '合规手册', '参考知识', '参考文献', '品牌策略', 'Brief', '模板', '品牌元素', '视觉参考', '参考素材', '会议信息', '目标解读材料', '其他参考知识'];

function addMeetingUpdateReason(
  reasons: MeetingUpdateReason[] | undefined,
  reason: MeetingUpdateReason
): MeetingUpdateReason[] {
  return reasons?.includes(reason) ? reasons : [...(reasons || []), reason];
}

const initialLibrary: LibraryItem[] = [
  { id: 1, cat: '热点洞察', title: '小红书肾脏健康热点观察 2026-05', meta: 'CMS洞察 · 热点词/互动趋势', cms: true, def: true, addedAt: Date.now() - 9 * 86400000, validUntil: '2026-11-30', brand: '拜新同' },
  { id: 2, cat: '合规手册', title: '公众渠道疾病教育合规手册', meta: 'Word · 全局资料 · 最新版', cms: false, def: true, addedAt: Date.now() - 8 * 86400000 },
  { id: 3, cat: '参考知识', title: '肾脏健康疾病教育参考知识包', meta: 'PDF/Excel · 12条知识点', cms: false, def: true, addedAt: Date.now() - 7 * 86400000, brand: '拜新同' },
  { id: 4, cat: 'Brief', title: '2026 品牌沟通 Briefing', meta: 'PDF · 2.4MB · 本地上传', cms: false, def: true, addedAt: Date.now() - 6 * 86400000 },
  { id: 5, cat: '品牌策略', title: '心肾品牌策略要点 2026', meta: 'PPT · 品牌策略主线', cms: false, def: true, addedAt: Date.now() - 5 * 86400000, brand: '拜新同' },
  { id: 6, cat: '参考知识', title: 'Approved Claims Library', meta: 'CMS · Approved · 可追溯', cms: true, def: true, addedAt: Date.now() - 4 * 86400000, validUntil: '2027-04-30' },
  { id: 7, cat: '品牌元素', title: 'Bayer Blue-Green Visual Kit 2026', meta: 'CMS · Brand Kit · Approved', cms: true, def: true, addedAt: Date.now() - 3 * 86400000, validUntil: '2026-09-12' },
  { id: 8, cat: '参考知识', title: '患者教育手册:慢性肾病风险认知', meta: 'CMS · Approved · 2026-04-12', cms: true, def: false, addedAt: Date.now() - 2 * 86400000, validUntil: '2027-03-31', brand: '拜新同' },
  { id: 9, cat: '热点洞察', title: '公众平台高互动标题样本', meta: '本地上传 · 20条样本', cms: false, def: false, addedAt: Date.now() - 86400000, brand: '拜唐苹' },
  { id: 10, cat: '模板', title: '房颤卒中预防：从风险识别到剂量管理', meta: 'PPT 模板 · 16:9 · 32 页', cms: false, def: true, addedAt: Date.now() - 12 * 3600000 },
  { id: 11, cat: '参考知识', title: '2025 肾病科普素材包（已过期）', meta: 'CMS · Approved · 已过期', cms: true, def: true, addedAt: Date.now() - 40 * 86400000, validUntil: '2026-06-30', brand: '拜新同' },
  { id: 12, cat: '参考知识', title: '拜唐苹餐后血糖管理要点', meta: 'CMS · Approved · 糖尿病教育', cms: true, def: true, addedAt: Date.now() - 3 * 86400000, validUntil: '2027-01-31', brand: '拜唐苹' },
  { id: 13, cat: 'Brief', title: '拜唐苹患者教育 Brief 2026', meta: 'PDF · 患者沟通主线', cms: false, def: true, addedAt: Date.now() - 2 * 86400000, brand: '拜唐苹' },
  { id: 14, cat: '品牌策略', title: '优迈渠道沟通与合规要点', meta: 'PPT · 市场部策略', cms: false, def: true, addedAt: Date.now() - 4 * 86400000, brand: '优迈' },
  { id: 15, cat: '热点洞察', title: '优迈相关疾病教育话题观察', meta: 'CMS洞察 · 互动趋势', cms: true, def: true, addedAt: Date.now() - 36 * 3600000, validUntil: '2026-12-31', brand: '优迈' },
  { id: 16, cat: '参考知识', title: '爱格希临床证据速览', meta: 'CMS · Approved · 可追溯', cms: true, def: true, addedAt: Date.now() - 5 * 86400000, validUntil: '2027-02-28', brand: '爱格希' },
  { id: 17, cat: '热点洞察', title: '爱格希学术会议热点摘录', meta: '本地上传 · Congress notes', cms: false, def: false, addedAt: Date.now() - 18 * 3600000, brand: '爱格希' },
  { id: 18, cat: '病例素材', title: 'CKD 合并代谢风险患者病例资料', meta: 'PDF · 病史/检查/诊疗经过', cms: false, def: true, addedAt: Date.now() - 10 * 3600000 },
  { id: 19, cat: '点评示例', title: '肾内科病例专家点评示例', meta: 'Word · 结构与表达参考', cms: false, def: true, addedAt: Date.now() - 8 * 3600000 },
  { id: 20, cat: '视觉参考', title: 'CONFIDENCE周周谈海报参考', meta: 'PNG · 视觉参考 · 3:4', cms: false, def: true, addedAt: Date.now() - 6 * 3600000, contentType: 'image', contentUrl: '/image-templates/confidence-talk.png', fileName: 'confidence-talk.png' },
  { id: 21, cat: '视觉参考', title: 'Radimetrics 剂量管理视觉参考', meta: 'PNG · 视觉参考 · 3:4', cms: false, def: true, addedAt: Date.now() - 5 * 3600000, contentType: 'image', contentUrl: '/image-templates/radimetrics.png', fileName: 'radimetrics.png' },
  { id: 22, cat: '目标解读材料', title: '2024 KDIGO CKD 临床实践指南（节选）', meta: 'PDF · 指南原文 · 待解读', cms: false, def: true, addedAt: Date.now() - 9 * 3600000 },
  { id: 23, cat: '目标解读材料', title: 'FIDELIO-DKD 关键终点数据摘要', meta: 'PDF · 研究原文 · 待解读', cms: true, def: true, addedAt: Date.now() - 7 * 3600000, validUntil: '2027-06-30' },
  { id: 24, cat: '参考素材', title: '糖尿病饮食教育短视频参考要点', meta: '患者教育 · 10秒脚本与画面参考', cms: false, def: true, addedAt: Date.now() - 4 * 3600000 },
  {
    id: STORYLINE_DEMO_MATERIAL_ID,
    cat: '参考知识',
    title: '肾内科专家周周谈',
    meta: '栏目结构 · 现状背景 / 核心问题 / 应对思路 / 支持依据 / 总结',
    cms: false,
    def: false,
    referenced: false,
    addedAt: Date.now() - 3 * 3600000,
    contentType: 'text',
    fileName: '肾内科专家周周谈.txt',
    contentText: storylineDemoMaterialText(),
  },
  {
    id: STORYLINE_DEMO_PROJECT_MATERIAL_ID,
    cat: '品牌策略',
    title: '慢性肾病早期识别项目资料',
    meta: '本期可用内容 · 受众 / 核心问题 / 随访建议',
    cms: false,
    def: false,
    referenced: false,
    addedAt: Date.now() - 3 * 3600000 + 1000,
    contentType: 'text',
    fileName: '慢性肾病早期识别项目资料.txt',
    contentText: storylineDemoProjectMaterialText(),
  },
];

const tabNames = {
  insight: '海报与图片',
  'topic-recommendation': '话题推荐',
  literature: '推荐文献',
  storyline: '故事线',
  copy: '文案生成',
  'rich-text': '图文',
  team: '团队修改',
  visual: '图片生成',
  'video-script': '视频脚本',
  'video-render': '视频生成',
  'video-brief': '视频需求',
  'video-hero': '主视觉参考',
  'video-storyboard': '分镜脚本',
  'video-frames': '分镜参考图',
  'ppt-outline': '页面脚本',
  'article-outline': '推文大纲',
  'long-image-outline': '长图大纲',
  'ppt-design': 'PPT生成',
  brief: '任务提案',
  'meeting-template-brief': '会议物料模板需求',
  'meeting-templates': '会议模板',
  'meeting-sessions': '场次物料',
  'poster-plan-b': '海报列表',
  'poster-plan-c': '海报/图片列表',
  submit: 'Veeva提交',
};

function comparableCopyText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function findCopyIndexByText(copies: CopyItem[], text: string): number {
  const target = comparableCopyText(text);
  if (!target) return -1;
  return copies.findIndex((copy) => comparableCopyText(copy.body) === target);
}

function findCopyIndexForRevision(
  copies: CopyItem[],
  revisionBase: string,
  revisions: CopyRevision[]
): number {
  const baseIndex = findCopyIndexByText(copies, revisionBase);
  if (baseIndex >= 0) return baseIndex;
  if (!revisionBase || revisions.length === 0) return -1;
  return findCopyIndexByText(copies, latestCopyText(revisionBase, revisions));
}

const posterData = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 900 560'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%23eaf7ff'/%3E%3Cstop offset='1' stop-color='%23f4fff0'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='900' height='560' fill='url(%23g)'/%3E%3Ccircle cx='720' cy='110' r='100' fill='%2369BE28' opacity='.22'/%3E%3Ccircle cx='145' cy='115' r='82' fill='%231d6bff' opacity='.16'/%3E%3Cpath d='M560 360c90-100 190-85 260-28v228H520c-35-68-27-137 40-200z' fill='%2369BE28' opacity='.24'/%3E%3Crect x='54' y='46' width='118' height='42' rx='21' fill='%23103C8F'/%3E%3Ctext x='83' y='73' font-size='24' font-weight='700' fill='white'%3EBayer%3C/text%3E%3Ctext x='70' y='175' font-size='58' font-weight='900' fill='%23103C8F'%3E%E8%82%BE%E8%84%8F%E5%81%A5%E5%BA%B7%3C/text%3E%3Ctext x='70' y='248' font-size='58' font-weight='900' fill='%23103C8F'%3E%E4%B8%8D%E6%AD%A2%E7%9C%8B%E7%97%87%E7%8A%B6%3C/text%3E%3Ctext x='74' y='316' font-size='28' fill='%2340536a'%3E%E4%BA%86%E8%A7%A3%E9%A3%8E%E9%99%A9%E5%9B%A0%E7%B4%A0%EF%BC%8C%E5%87%BA%E7%8E%B0%E7%96%91%E9%97%AE%E6%97%B6%E8%AF%B7%E5%92%A8%E8%AF%A2%E4%B8%93%E4%B8%9A%E5%8C%BB%E7%94%9F%3C/text%3E%3Crect x='70' y='410' width='420' height='64' rx='32' fill='%23fff' stroke='%23cfe0f1'/%3E%3Ctext x='100' y='452' font-size='24' fill='%231d5aa7'%3E%E7%96%BE%E7%97%85%E6%95%99%E8%82%B2%E5%86%85%E5%AE%B9%EF%BD%9C%E4%BB%85%E4%BE%9B%E7%A7%91%E6%99%AE%E5%8F%82%E8%80%83%3C/text%3E%3C/svg%3E";

type Screen = 'home' | 'library' | 'brandKb' | 'assets' | 'skills' | 'workspace';

/** 对话区模型池三档：调度不同成本/能力的后端模型组合 */
const MODEL_POOL_OPTIONS = ['快速', '均衡', '极致'] as const;
type ModelPool = (typeof MODEL_POOL_OPTIONS)[number];

type EditorTarget =
  | { kind: 'image'; index: number }
  | { kind: 'long-image'; index: number }
  | { kind: 'poster-plan-b'; requestId: string }
  | { kind: 'poster-plan-c'; requestId: string }
  | { kind: 'image-studio'; productId: string }
  | { kind: 'ppt-slide'; index: number }
  | { kind: 'meeting-poster'; source: 'template' | 'session' }
  | { kind: 'meeting-ppt'; source: 'template' | 'session'; index: number };

/** 页面脚本只参考已引用的参考知识与参考文献；病例、证据等流程沿用各自素材 */
function outlineReferenceMaterials(library: LibraryItem[], source?: HomeEntrySource | null): LibraryItem[] {
  if (source && source !== 'promo') return library;
  return proposalReferenceMaterials(library);
}

const emptyWorkspaceState = (): AppState => ({
  tabs: [],
  active: null,
  insight: false,
  topicRecommendation: false,
  literature: false,
  copy: false,
  richText: false,
  team: false,
  visual: false,
  videoScript: false,
  videoRender: false,
  videoBrief: false,
  videoHero: false,
  videoStoryboard: false,
  videoFrames: false,
  pptOutline: false,
  articleOutline: false,
  longImageOutline: false,
  pptDesign: false,
  brief: false,
  storyline: false,
  meetingTemplates: false,
  meetingSessions: false,
  posterPlanB: false,
  posterPlanC: false,
  submit: false,
});

function pptWithLangNotes<T extends { slides: { page: number; speakerNotes?: string }[] }>(
  item: T,
  lang: Lang = getLang()
): T {
  return localizeVersionSpeakerNotes(item, lang);
}

type GenerationLangState = {
  storyline: Lang;
  outline: Lang;
  ppt: Lang;
  explicit: { storyline: boolean; outline: boolean; ppt: boolean };
};

function defaultGenerationLangs(lang: Lang = getLang()): GenerationLangState {
  return {
    storyline: lang,
    outline: lang,
    ppt: lang,
    explicit: { storyline: false, outline: false, ppt: false },
  };
}

function isOriginalSampleOutline(outline: PptOutline): boolean {
  return outline.chapters.some((chapter) => chapter.id.startsWith('mock-outline'));
}

/** 中文样稿大纲才套用内置中文成品幻灯；英文样稿要按当前大纲重新排版 */
function isZhSampleOutline(outline: PptOutline): boolean {
  return outline.chapters.some(
    (chapter) => chapter.id.startsWith('mock-outline') && !chapter.id.startsWith('mock-outline-en')
  );
}

function generatedDeckTitle(outline: PptOutline, productName?: string): string {
  const task = [productName, outline.scenario].filter(Boolean).join(' · ');
  const preset = outline.chapters.some((chapter) => chapter.pages.some((page) => page.id.startsWith('mock-page-')));
  return preset && task ? task : outline.title;
}

const POSTER_SHOW_CANVA_AND_EDITABLE_ENTRIES = false;

type ReportPosterActivity = (step: PosterActivityStep) => void;

const posterActivityText = (zh: string, en: string) => getLang() === 'en' ? en : zh;

function interruptPosterActivity(steps: PosterActivityStep[]): PosterActivityStep[] {
  return steps.some(step => step.status === 'running')
    ? steps.map(step => step.status === 'running' ? { ...step, status: 'interrupted' } : step)
    : steps;
}

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('home');
  const [personalKbUploadOpen, setPersonalKbUploadOpen] = useState(false);
  const [personalKbPendingDelete, setPersonalKbPendingDelete] = useState<LibraryItem | null>(null);
  const [library, setLibrary] = useState(initialLibrary);
  const favoriteWrites = useRef(new Set<string>());
  const [batchLayers, setBatchLayers] = useState<{ task: string; products: ImageStudioProduct[] } | null>(null);
  const busyPosterIds = useRef(new Set<string>());
  const [processingIds, setProcessingIds] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    let active = true;
    readFavorites().then(saved => {
      if (!active) {
        saved.forEach(item => { if (item.contentUrl?.startsWith('blob:')) URL.revokeObjectURL(item.contentUrl); });
        return;
      }
      setLibrary(prev => [...saved.filter(item => !prev.some(existing =>
        existing.id === item.id || (item.posterProductId && existing.posterProductId === item.posterProductId &&
          existing.posterTaskId === item.posterTaskId))), ...prev]);
    }).catch(() => { if (active) toast('浏览器未能读取本地收藏，请检查存储权限。'); });
    return () => { active = false; };
  }, []);
  const [uploadingMaterials, setUploadingMaterials] = useState<LibraryItem[]>([]);
  const [libSearch, setLibSearch] = useState('');
  const [libSelectedIds, setLibSelectedIds] = useState<number[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const voiceBaseRef = useRef('');
  const speech = useSpeechRecognition({
    lang: 'zh-CN',
    onFinal: (chunk) => {
      const piece = chunk.trim();
      if (!piece) return;
      const next = `${voiceBaseRef.current}${voiceBaseRef.current && !voiceBaseRef.current.endsWith(' ') ? ' ' : ''}${piece}`;
      voiceBaseRef.current = next;
      setInputValue(next);
    },
  });
  const [homeAgentIntent, setHomeAgentIntent] = useState<HomeEntryIntent | null>(null);
  const [selectedModel, setSelectedModel] = useState<ModelPool>('均衡');
  /** 本次输入作用于当前页，还是全局（全部页面/内容） */
  const [promptEditScope, setPromptEditScope] = useState<'page' | 'global'>('page');
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [insightSummary, setInsightSummary] = useState('');
  const [hotInsightReport, setHotInsightReport] = useState<HotInsightReport | null>(null);
  const [recommendedTopics, setRecommendedTopics] = useState<TopicRecommendationItem[]>([]);
  const [literatureResults, setLiteratureResults] = useState<LiteratureArticle[]>([]);
  const [literatureSearching, setLiteratureSearching] = useState(false);
  const [literatureRecommendOpen, setLiteratureRecommendOpen] = useState(false);
  const [addedLiteratureIds, setAddedLiteratureIds] = useState<string[]>([]);
  const [contentBrief, setContentBrief] = useState<ContentBrief | null>(null);
  const [storylineContent, setStorylineContent] = useState('');
  const [generationLangs, setGenerationLangs] = useState<GenerationLangState>(() => defaultGenerationLangs());
  const [pptDeckLang, setPptDeckLang] = useState<Lang | null>(null);
  const [notesLang, setNotesLang] = useState<Lang | null>(null);
  const generationLangsRef = useRef(generationLangs);
  const pptDeckLangRef = useRef(pptDeckLang);
  const notesLangRef = useRef(notesLang);
  const storylineContentRef = useRef(storylineContent);
  generationLangsRef.current = generationLangs;
  pptDeckLangRef.current = pptDeckLang;
  notesLangRef.current = notesLang;
  storylineContentRef.current = storylineContent;
  const [meetingMaterials, setMeetingMaterials] = useState<MeetingMaterialsState>(emptyMeetingMaterials);
  const [posterPlanB, setPosterPlanB] = useState<PosterPlanBState>(emptyPosterPlanB);
  const [posterPlanC, setPosterPlanC] = useState<PosterPlanCState>(emptyPosterPlanC);
  const [imageStudio, setImageStudio] = useState<ImageStudioState>(emptyImageStudio);
  const imageStudioRef = useRef(imageStudio);
  imageStudioRef.current = imageStudio;
  const [composePlusMenuOpen, setComposePlusMenuOpen] = useState(false);
  const [posterSkillMenuOpen, setPosterSkillMenuOpen] = useState(false);
  const [posterBrandPickerOpen, setPosterBrandPickerOpen] = useState(false);
  const [posterFavoriteTask, setPosterFavoriteTask] = useState<string | null>(null);
  const [posterBrandGuidelinesOpen, setPosterBrandGuidelinesOpen] = useState(false);
  const posterJobsRef = useRef<Map<string, Promise<void>>>(new Map());
  const posterQueueRunningRef = useRef(false);
  const posterEditorDirtyRef = useRef(false);
  const [posterEditorDirty, setPosterEditorDirty] = useState(false);
  const [posterUnsavedOpen, setPosterUnsavedOpen] = useState(false);
  const posterUnsavedActionRef = useRef<null | (() => void)>(null);
  const [brushClearToken, setBrushClearToken] = useState(0);
  const [editingQueueId, setEditingQueueId] = useState<string | null>(null);
  const editingQueueIdRef = useRef<string | null>(null);
  const drainPosterQueueRef = useRef<() => Promise<void>>(async () => undefined);
  const posterSkills = useMemo(
    () => [BUILTIN_POSTER_SKILL, ...loadPersonalSkills().map((skill) => ({ id: skill.id, name: skill.name, description: skill.description }))],
    [composePlusMenuOpen]
  );
  const [videoStudio, setVideoStudio] = useState<VideoStudioState>(emptyVideoStudio);
  const [aiVideoFocus, setAiVideoFocus] = useState<AiVideoFocus | null>(null);
  const [aiVideoClips, setAiVideoClips] = useState<AiVideoClip[]>(() => placeClips(AI_VIDEO_CLIPS));
  const aiVideoApiRef = useRef<AiVideoStudioApi | null>(null);
  const publishAiVideoClips = useCallback((next: AiVideoClip[]) => setAiVideoClips(next), []);
  const bindAiVideoStudio = useCallback((api: AiVideoStudioApi | null) => {
    aiVideoApiRef.current = api;
  }, []);
  const [addMeetingSessionOpen, setAddMeetingSessionOpen] = useState(false);
  const [meetingReuploadConfirm, setMeetingReuploadConfirm] = useState<{
    sessionId: string;
    info: MeetingSessionInfo;
    templateChanged: boolean;
  } | null>(null);
  const [meetingTemplateRefreshConfirmOpen, setMeetingTemplateRefreshConfirmOpen] = useState(false);
  const [meetingInfoDraft, setMeetingInfoDraft] = useState<MeetingSessionInfo | null>(null);
  const [topicInsightReportText, setTopicInsightReportText] = useState('');
  const [copies, setCopies] = useState<CopyItem[]>([]);
  const [teamResult, setTeamResult] = useState<TeamResult | null>(null);
  const [videoResult, setVideoResult] = useState<VideoResult | null>(null);
  const [videoVersions, setVideoVersions] = useState<VideoRenderVersion[]>([]);
  const [selectedVideoVersionId, setSelectedVideoVersionId] = useState<string | null>(null);
  const [selectedVideoIds, setSelectedVideoIds] = useState<string[]>([]);
  const [draggingVideoId, setDraggingVideoId] = useState<string | null>(null);
  const [showVideoScriptEditModal, setShowVideoScriptEditModal] = useState(false);
  const [videoScriptDraft, setVideoScriptDraft] = useState('');
  const [videoScriptEditTargetId, setVideoScriptEditTargetId] = useState<string | null>(null);
  const [pptResult, setPptResult] = useState<PptResult | null>(null);
  const [pptOutline, setPptOutline] = useState<PptOutline | null>(null);
  const [pptOutlineGenSnapshot, setPptOutlineGenSnapshot] = useState<PptOutlineGenSnapshot | null>(null);
  const [pptEvidenceConfirmOpen, setPptEvidenceConfirmOpen] = useState(false);
  const [complianceNextOpen, setComplianceNextOpen] = useState(false);
  const [riskStage, setRiskStage] = useState<'storyline' | 'outline' | 'ppt'>('storyline');
  const [riskLocations, setRiskLocations] = useState<Array<{ label: string; quote: string; pageIndex?: number; pageId?: string }>>([]);
  const [uncategorizedGenerateOpen, setUncategorizedGenerateOpen] = useState(false);
  const [articleOutline, setArticleOutline] = useState<ArticleOutline | null>(null);
  const [longImageOutline, setLongImageOutline] = useState<PptOutline | null>(null);
  const [selectedLongImageTemplateId, setSelectedLongImageTemplateId] = useState<string | null>(null);
  const [pptVersions, setPptVersions] = useState<PptDesignVersion[]>([]);
  const [selectedPptVersionId, setSelectedPptVersionId] = useState<string | null>(null);
  const [selectedPptTemplateId, setSelectedPptTemplateId] = useState<string | null>(null);
  const [pptWizard, setPptWizard] = useState<{
    active: boolean;
    step: 'audience' | 'scenario' | 'path' | null;
    audience: string;
    scenario: string;
    pendingNote: string;
  } | null>(null);
  const [videoWizard, setVideoWizard] = useState<{
    active: boolean;
    pendingNote: string;
  } | null>(null);
  const [visualWizard, setVisualWizard] = useState<{
    active: boolean;
    step: 'count' | 'ask';
    pendingNote: string;
    templateHint: string;
    imagesPerCopy?: number;
  } | null>(null);
  const [imageTemplateModal, setImageTemplateModal] = useState<{
    pendingNote: string;
    templateHint: string;
    imagesPerCopy: number;
  } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [demoScenario, setDemoScenario] = useState<DemoScenario>(() => loadDemoScenario());
  const [demoScriptStep, setDemoScriptStep] = useState<DemoScriptStep>('idle');
  const [state, setState] = useState<AppState>(emptyWorkspaceState());
  const [richTextContent, setRichTextContent] = useState('');
  const [scriptContent, setScriptContent] = useState('');
  const [guides, setGuides] = useState<string[]>(['基于默认素材生成话题洞察:']);
  const [selectedPrompt, setSelectedPrompt] = useState('');
  const [toastText, setToastText] = useState('');
  const [showToast, setShowToast] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editorTarget, setEditorTarget] = useState<EditorTarget | null>(null);
  const [userRole, setUserRole] = useState<UserRole>(() => loadUserRole());
  const [signedIn, setSignedInState] = useState(() => isSignedIn());
  const [homePromoDraft, setHomePromoDraft] = useState('');
  const [homePromoAttachments, setHomePromoAttachments] = useState<LibraryItem[]>([]);
  const homePromoAttachRef = useRef(false);
  const [currentBrand, setCurrentBrand] = useState<ContentBrand>(() => loadContentBrand());

  useEffect(() => {
    return subscribeLang((lang) => {
      // 平台语言只影响尚未生成、也未被明确指定的生成语言；已生成内容保持原语言
      if (generationLangsRef.current.explicit.storyline || storylineContentRef.current.trim()) return;
      setGenerationLangs((prev) => ({
        storyline: lang,
        outline: prev.explicit.outline ? prev.outline : lang,
        ppt: prev.explicit.ppt ? prev.ppt : lang,
        explicit: prev.explicit,
      }));
    });
  }, []);

  const handleBrandChange = (brand: ContentBrand) => {
    setCurrentBrand(brand);
    saveContentBrand(brand);
  };
  const [reviewTasks, setReviewTasks] = useState<ReviewTask[]>(() => loadReviewTasks());
  const [activeReviewTaskId, setActiveReviewTaskId] = useState<string | null>(null);
  const [reviewPptPageIndex, setReviewPptPageIndex] = useState(0);
  const [reviewPptNotes, setReviewPptNotes] = useState<Record<number, PptReviewComment[]>>({});
  const [reviewPptNoteDraft, setReviewPptNoteDraft] = useState('');
  const [reviewPptNoteImageDraft, setReviewPptNoteImageDraft] = useState<string | null>(null);
  const [reviewerReplyDrafts, setReviewerReplyDrafts] = useState<Record<string, string>>({});
  const [reviewerReplyImageDrafts, setReviewerReplyImageDrafts] = useState<Record<string, string>>(
    {}
  );
  const [creatorRightTab, setCreatorRightTab] = useState<'ai' | 'tasks' | 'comments'>('ai');
  const [modificationTasks, setModificationTasks] = useState<ModificationTask[]>(() =>
    createMockModificationTasks()
  );
  const [modificationTaskFilter, setModificationTaskFilter] =
    useState<ModificationTaskFilter>('all');
  const [workspaceElementSel, setWorkspaceElementSel] = useState<{
    slideIndex: number;
    elementId: string;
    label: string;
    isText: boolean;
    svgMarkup: string;
  } | null>(null);
  const [workspaceElementBusy, setWorkspaceElementBusy] = useState(false);
  const [creatorReplyDrafts, setCreatorReplyDrafts] = useState<Record<string, string>>({});
  const [creatorReplyImageDrafts, setCreatorReplyImageDrafts] = useState<Record<string, string>>(
    {}
  );
  const [creatorPptPageIndex, setCreatorPptPageIndex] = useState(0);
  const [pptPageVersionEpoch, setPptPageVersionEpoch] = useState(0);
  const [previewedImageAssetKey, setPreviewedImageAssetKey] = useState<VisualAssetKey | null>(null);
  const [imagePageVersionEpoch, setImagePageVersionEpoch] = useState(0);
  const [copyRevisions, setCopyRevisions] = useState<CopyRevision[]>([]);
  const [copyRevisionBase, setCopyRevisionBase] = useState('');
  const [teamAssigneeRoles, setTeamAssigneeRoles] = useState<('medical' | 'marketing')[]>([]);
  const [editorSrc, setEditorSrc] = useState('');
  const [editorSvg, setEditorSvg] = useState<string | undefined>();
  const [modalContent, setModalContent] = useState({ title: '', body: '' });
  const [showModal, setShowModal] = useState(false);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [generatedImageMeta, setGeneratedImageMeta] = useState<GeneratedImageMeta[]>([]);
  const [imageReviewOrigins, setImageReviewOrigins] = useState<string[]>([]);
  const [imageReviewStatuses, setImageReviewStatuses] = useState<ImageReviewStatus[]>([]);
  const [selectedImages, setSelectedImages] = useState<boolean[]>([]);
  const [selectedTopics, setSelectedTopics] = useState<boolean[]>([true, true, false, false]);
  const [copyCountPerTopic, setCopyCountPerTopic] = useState(3);
  const [selectedCopies, setSelectedCopies] = useState<boolean[]>([true, false, false]);
  const [editingCopy, setEditingCopy] = useState('');
  const [showCopyEditModal, setShowCopyEditModal] = useState(false);
  const [teamModificationInProgress, setTeamModificationInProgress] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [teamReviewTarget, setTeamReviewTarget] = useState<TeamContentType | null>(null);
  const [teamReviewPosterPlanBRequestId, setTeamReviewPosterPlanBRequestId] =
    useState<string | null>(null);
  const [teamReviewPosterPlanCRequestId, setTeamReviewPosterPlanCRequestId] =
    useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState('');
  const [deadline, setDeadline] = useState('');
  const [taskTitle, setTaskTitle] = useState(DEFAULT_SESSION_TITLE);
  const [titleLocked, setTitleLocked] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [sessionSearch, setSessionSearch] = useState('');
  const [homeHistoryTab, setHomeHistoryTab] = useState<'generate' | 'collect'>(() =>
    isReviewerRole(loadUserRole()) ? 'collect' : 'generate'
  );
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [contextPanelOpen, setContextPanelOpen] = useState(true);
  const [compactPane, setCompactPane] = useState<'context' | 'preview' | 'chat' | null>(null);
  const [chatPanelOpen, setChatPanelOpen] = useState(true);
  const [previewPanelOpen, setPreviewPanelOpen] = useState(false);
  const [chatPanelWidth, setChatPanelWidth] = useState<number | null>(null);
  const [contextPanelWidth, setContextPanelWidth] = useState<number | null>(null);
  const [previewChatSwapped, setPreviewChatSwapped] = useState(false);
  const [composerIntake, setComposerIntake] = useState(false);
  const composerSeedPromptRef = useRef('');
  const [composerEntry, setComposerEntry] = useState(false);
  const [composerScene, setComposerScene] = useState<HomeEntrySource | null>(null);
  const [composerFormat, setComposerFormat] = useState<string | null>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const chatFileReads = useRef(0);
  const lastChatFileId = useRef(0);
  const posterSession = useRef(currentSessionId);
  posterSession.current = currentSessionId;
  useEffect(()=>{
    if (currentSessionId) return restorePosterPreviews(currentSessionId);
  },[currentSessionId]);
  const [posterModel, setPosterModel] = useState<PosterModelId>(DEFAULT_MODEL);
  const activePosterActivities = useRef(new Set<string>());
  const [posterConfig, setPosterConfig] = useState<PosterConfig|null>(null);
  const [posterDialog, setPosterDialog] = useState<'connect'|'billing'|'offline'|null>(null);
  const posterOffline = useRef(false);
  const posterConfigPending = useRef(true);
  const disconnectPoster = () => {
    posterOffline.current = true;
    setPosterConfig(config => config?.publicAccess ? { ...config, configured: false } : null);
    setPosterDialog('offline');
  };
  const openPosterConnection = () => setPosterDialog(posterOffline.current ? 'offline' : 'connect');
  const requirePosterAccess = (error: unknown) => {
    if ((error as { code?: string })?.code !== 'POSTER_ACCESS_REQUIRED') return false;
    setPosterConfig(config => config?.hosted ? { ...config, configured: false, accessRequired: true } : config);
    setPosterDialog('connect');
    void readPosterConfig().then(setPosterConfig).catch(() => {});
    return true;
  };
  useEffect(()=>{
    let cancelled = false;
    readPosterConfig().then(status=>{ if (!cancelled) setPosterConfig(status); }).catch(error=>{
      if (!cancelled && error instanceof PosterOfflineError) posterOffline.current = true;
    }).finally(() => {
      if (!cancelled) posterConfigPending.current = false;
    });
    return ()=>{cancelled=true;};
  },[]);
  const canGeneratePoster = () => {
    if (posterConfigPending.current && isHostedPosterPage()) {
      toast('正在连接线上海报服务，请稍候。');
      return false;
    }
    if (!posterConfig?.configured || posterOffline.current) { openPosterConnection(); return false; }
    if (!posterConfig.modelSelection || !posterConfig.chatModel) { toast('请重启本机 CMS 服务后刷新页面。'); return false; }
    return true;
  };
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; title: string } | null>(null);
  const [rollbackConfirm, setRollbackConfirm] = useState<ModificationTask | null>(null);
  const isHydratingRef = useRef(false);
  const autoTitleSessionRef = useRef<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerCat, setPickerCat] = useState(cats[0]);
  const [pickerTarget, setPickerTarget] = useState<'workspace' | 'chat'>('workspace');
  const [pickerTab, setPickerTab] = useState<'upload' | 'cms'>('upload');
  const [pickerMode, setPickerMode] = useState<'manage' | 'reference'>('manage');
  const [previewMaterial, setPreviewMaterial] = useState<LibraryItem | null>(null);
  const [workspacePreviewMaterial, setWorkspacePreviewMaterial] = useState<LibraryItem | null>(null);
  const [creationMethodOpen, setCreationMethodOpen] = useState(false);
  const [openPickedMaterialInPreview, setOpenPickedMaterialInPreview] = useState(false);
  const [entryContext, setEntryContext] = useState<HomeEntryContext | null>(null);
  const [flowEntry, setFlowEntry] = useState<ContentFlowEntry | null>(null);
  const [deckCreateMode, setDeckCreateMode] = useState<DeckCreateMode>('new');
  const [selectedProduct, setSelectedProduct] = useState<TaskProduct | null>(null);
  const posterBrand = posterBrandGuideline(selectedProduct);
  const posterPalette = posterBrand?.palette ?? [];
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [pendingHomeComposer, setPendingHomeComposer] = useState(false);

  const feedRef = useRef<HTMLDivElement>(null);
  const workspaceFileInputRef = useRef<HTMLInputElement>(null);
  const homePromoFileInputRef = useRef<HTMLInputElement>(null);
  const pptImportInputRef = useRef<HTMLInputElement>(null);
  const posterImportInputRef = useRef<HTMLInputElement>(null);
  const imageStudioUploadRef = useRef<HTMLInputElement>(null);
  const composePlusMenuRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  const pptWizardRef = useRef(pptWizard);
  const skipPptEvidenceCheckRef = useRef(false);
  const pendingPptGenerateCommandRef = useRef('生成PPT');
  const complianceNextPassRef = useRef(false);
  const skipComplianceNextRef = useRef(false);
  const complianceNextActionRef = useRef<(() => void) | null>(null);
  const complianceSnapshotRef = useRef({
    storyline: '',
    outline: null as PptOutline | null,
    slides: [] as Array<{ page?: number; title?: string; bullets?: string[]; speakerNotes?: string }>,
    promo: false,
  });
  const openTeamReviewRef = useRef<
    (type: TeamContentType, posterPlanBRequestId?: string, posterPlanCRequestId?: string) => void
  >(() => {});
  const bypassUncategorizedGenerateRef = useRef(false);
  const pendingUncategorizedGenerateRef = useRef<{
    text: string;
    via: 'quick' | 'command' | 'storyline';
  } | null>(null);
  const videoWizardRef = useRef(videoWizard);
  const visualWizardRef = useRef(visualWizard);
  const lastAiRetryRef = useRef<(() => void) | null>(null);
  const demoTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pendingTopicInsightNoteRef = useRef('');
  const topicInsightUploadPendingRef = useRef(false);
  const uploadTimersRef = useRef<Record<number, number>>({});
  stateRef.current = state;
  complianceSnapshotRef.current = {
    storyline: storylineContent,
    outline: pptOutline,
    slides: pptResult?.slides ?? [],
    promo: entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT',
  };
  pptWizardRef.current = pptWizard;
  videoWizardRef.current = videoWizard;
  visualWizardRef.current = visualWizard;
  const videoStudioRef = useRef(videoStudio);
  videoStudioRef.current = videoStudio;

  const enqueueUploadingMaterial = (item: LibraryItem) => {
    setUploadingMaterials((prev) => [item, ...prev.filter((entry) => entry.id !== item.id)]);
    const previousTimer = uploadTimersRef.current[item.id];
    if (previousTimer) window.clearTimeout(previousTimer);
    uploadTimersRef.current[item.id] = window.setTimeout(() => {
      setUploadingMaterials((prev) => prev.filter((entry) => entry.id !== item.id));
      delete uploadTimersRef.current[item.id];
    }, 8000);
  };

  const cancelUploadingMaterial = (item: LibraryItem) => {
    const timer = uploadTimersRef.current[item.id];
    if (timer) {
      window.clearTimeout(timer);
      delete uploadTimersRef.current[item.id];
    }
    setUploadingMaterials((prev) => prev.filter((entry) => entry.id !== item.id));
    const isTransientUpload = Boolean(item.fileName) && !item.cms && !item.def && !item.literatureId;
    setLibrary((prev) =>
      isTransientUpload
        ? prev.filter((entry) => entry.id !== item.id)
        : prev.map((entry) => (entry.id === item.id ? { ...entry, referenced: false } : entry))
    );
    if (item.literatureId) {
      setAddedLiteratureIds((prev) => prev.filter((id) => id !== item.literatureId));
    }
    const pill = materialAttachmentPill(item);
    setAttachments((prev) => prev.filter((entry) => entry !== pill));
    if (previewMaterial?.id === item.id) setPreviewMaterial(null);
    toast(`已删除「${item.fileName || item.title}」`);
  };

  const buildWorkspaceSnapshot = useCallback(
    () => ({
      state,
      topics,
      copies,
      teamResult,
      videoResult,
      videoVersions,
      selectedVideoVersionId,
      pptResult,
      pptOutline,
      pptOutlineGenSnapshot,
      articleOutline,
      longImageOutline,
      selectedLongImageTemplateId,
      pptVersions,
      selectedPptVersionId,
      selectedPptTemplateId,
      contentBrief,
      storylineContent,
      generationLangs: {
        ...generationLangs,
        pptDeck: pptDeckLang,
        notes: notesLang,
      },
      meetingMaterials,
      posterPlanB,
      posterPlanC,
      imageStudio,
      videoStudio,
      richTextContent,
      scriptContent,
      generatedImages,
      generatedImageMeta,
      imageReviewOrigins,
      imageReviewStatuses,
      selectedImages,
      insightSummary,
      topicInsightReportText,
      hotInsightReport,
      recommendedTopics,
      selectedTopics,
      selectedCopies,
      copyRevisions,
      copyRevisionBase,
      selectedProduct,
      flowEntry,
      entryContext,
      pptWizard,
      videoWizard,
      visualWizard,
      modificationTasks,
    }),
    [
      state,
      topics,
      copies,
      teamResult,
      videoResult,
      videoVersions,
      selectedVideoVersionId,
      pptResult,
      pptOutline,
      pptOutlineGenSnapshot,
      articleOutline,
      longImageOutline,
      selectedLongImageTemplateId,
      pptVersions,
      selectedPptVersionId,
      selectedPptTemplateId,
      contentBrief,
      storylineContent,
      generationLangs,
      pptDeckLang,
      notesLang,
      meetingMaterials,
      posterPlanB,
      posterPlanC,
      imageStudio,
      videoStudio,
      richTextContent,
      scriptContent,
      generatedImages,
      generatedImageMeta,
      imageReviewOrigins,
      imageReviewStatuses,
      selectedImages,
      insightSummary,
      topicInsightReportText,
      hotInsightReport,
      recommendedTopics,
      selectedTopics,
      selectedCopies,
      copyRevisions,
      copyRevisionBase,
      selectedProduct,
      flowEntry,
      entryContext,
      pptWizard,
      videoWizard,
      visualWizard,
      modificationTasks,
    ]
  );

  const refreshSessionList = useCallback(() => {
    setSessions(ensureStorylineDemoSession(loadAllSessions()));
  }, []);

  const persistCurrentSession = useCallback(() => {
    if (!currentSessionId || isHydratingRef.current) return;
    const existing = getSession(currentSessionId);
    const session: ChatSession = {
      id: currentSessionId,
      title: taskTitle,
      titleLocked,
      createdAt: existing?.createdAt ?? Date.now(),
      updatedAt: Date.now(),
      messages,
      workspace: buildWorkspaceSnapshot(),
      projectId: existing?.projectId ?? activeProjectId ?? undefined,
    };
    saveSession(session);
    refreshSessionList();
  }, [
    currentSessionId,
    taskTitle,
    titleLocked,
    messages,
    buildWorkspaceSnapshot,
    refreshSessionList,
    activeProjectId,
  ]);

  const loadSessionIntoApp = useCallback((session: ChatSession) => {
    isHydratingRef.current = true;
    setCreatorPptPageIndex(0);
    setCreatorRightTab('ai');
    setPromptEditScope('page');
    setWorkspaceElementSel(null);
    setCurrentSessionId(session.id);
    if (session.workspace.entryContext?.source === 'insight') setPosterModel(DEFAULT_MODEL);
    setTaskTitle(session.title);
    const pendingPosterTitle = session.workspace.entryContext?.source === 'insight' &&
      !session.workspace.imageStudio?.conversation?.length && !session.messages.some(m=>m.role==='user') &&
      session.title === `${session.workspace.selectedProduct?.name}·海报`;
    const locked = session.titleLocked || (!pendingPosterTitle && session.title.trim() !== DEFAULT_SESSION_TITLE);
    setTitleLocked(locked);
    autoTitleSessionRef.current = locked ? session.id : null;
    setMessages(session.messages.map(message => {
      const activity = message.posterActivity;
      if (!activity || activePosterActivities.current.has(activity.id)) return message;
      const steps = interruptPosterActivity(activity.steps);
      return steps === activity.steps ? message : { ...message, posterActivity: { ...activity, steps } };
    }));
    const w = session.workspace;
    const legacy = w.state as AppState & { video?: boolean };
    const normalizeTabKey = (t: string): TabKey => {
      if (t === 'video' || t === 'video-script') return 'video-render';
      return t as TabKey;
    };
    const normalizedTabs = [...new Set((legacy.tabs || []).map(normalizeTabKey))] as TabKey[];
    const normalizedActive =
      legacy.active === ('video' as TabKey) || legacy.active === 'video-script'
        ? 'video-render'
        : normalizeTabKey(legacy.active as string);
    const normalizedState: AppState = {
      ...legacy,
      tabs: normalizedTabs,
      videoScript: false,
      videoRender: legacy.videoRender ?? legacy.videoScript ?? Boolean(legacy.video),
      topicRecommendation: legacy.topicRecommendation ?? false,
      literature: legacy.literature ?? false,
      storyline: legacy.storyline ?? false,
      meetingTemplates: legacy.meetingTemplates ?? false,
      meetingSessions: legacy.meetingSessions ?? false,
      posterPlanB: legacy.posterPlanB ?? false,
      posterPlanC: legacy.posterPlanC ?? false,
      videoBrief: legacy.videoBrief ?? false,
      videoHero: legacy.videoHero ?? false,
      videoStoryboard: legacy.videoStoryboard ?? false,
      videoFrames: legacy.videoFrames ?? false,
      richText: legacy.richText ?? false,
      brief: legacy.brief ?? false,
      articleOutline: legacy.articleOutline ?? false,
      longImageOutline: legacy.longImageOutline ?? false,
      active: normalizedActive,
    };
    setState(normalizedState);
    setTopics(w.topics);
    setCopies(w.copies);
    setTeamResult(w.teamResult);
    setVideoResult(w.videoResult);
    setVideoVersions(w.videoVersions || []);
    setSelectedVideoVersionId(w.selectedVideoVersionId ?? null);
    const savedPpt = w.pptResult;
    setPptResult(savedPpt && w.selectedPptVersionId === WORKSPACE_MOCK_PPT.id ?
      { ...savedPpt, title: WORKSPACE_MOCK_PPT.name } : savedPpt);
    const restoredOutline = w.pptOutline ?? null;
    setPptOutline(restoredOutline);
    const restoredHasPpt =
      Boolean(w.pptResult?.slides?.length) ||
      (w.pptVersions || []).some((version) => version.slides?.length);
    setPptOutlineGenSnapshot(
      w.pptOutlineGenSnapshot ??
        (restoredHasPpt && restoredOutline
          ? captureOutlineGenSnapshot(restoredOutline, w.selectedPptTemplateId ?? null)
          : null)
    );
    setArticleOutline(w.articleOutline ?? null);
    setLongImageOutline(normalizeLongImageOutline(w.longImageOutline));
    setSelectedLongImageTemplateId(w.selectedLongImageTemplateId ?? null);
    setPptVersions(Array.isArray(w.pptVersions) ? w.pptVersions : []);
    setSelectedPptVersionId(w.selectedPptVersionId);
    const storedPptTasks = (w.modificationTasks || []).filter(isPptDesignModificationTask);
    const hasPpt =
      Boolean(w.pptResult?.slides?.length) ||
      (w.pptVersions || []).some((version) => version.slides?.length);
    setModificationTasks((prev) => {
      const keepOthers = prev.filter((task) => !isPptDesignModificationTask(task));
      if (storedPptTasks.length) return [...keepOthers, ...storedPptTasks];
      if (hasPpt && w.selectedPptVersionId === WORKSPACE_MOCK_PPT.id) return [...keepOthers, ...createMockModificationTasks()];
      return keepOthers;
    });
    setSelectedPptTemplateId(w.selectedPptTemplateId ?? null);
    setContentBrief(normalizeContentBrief(w.contentBrief));
    setStorylineContent(w.storylineContent ?? '');
    {
      const saved = w.generationLangs;
      const fallback = defaultGenerationLangs();
      setGenerationLangs(
        saved
          ? {
              storyline: saved.storyline,
              outline: saved.outline,
              ppt: saved.ppt,
              explicit: saved.explicit ?? fallback.explicit,
            }
          : fallback
      );
      setPptDeckLang(saved?.pptDeck ?? (restoredHasPpt ? getLang() : null));
      setNotesLang(saved?.notes ?? null);
    }
    const meetingDefaults = emptyMeetingMaterials();
    setMeetingMaterials({
      ...meetingDefaults,
      ...w.meetingMaterials,
      kvBrief: {
        ...meetingDefaults.kvBrief,
        ...w.meetingMaterials?.kvBrief,
        visualReferences: w.meetingMaterials?.kvBrief?.visualReferences ?? [],
      },
      kvCandidates: w.meetingMaterials?.kvCandidates ?? [],
      templateBrief: {
        ...meetingDefaults.templateBrief,
        ...w.meetingMaterials?.templateBrief,
        posterRatio:
          w.meetingMaterials?.templateBrief?.posterRatio ||
          (w.meetingMaterials as { posterRatio?: string } | undefined)?.posterRatio ||
          meetingDefaults.templateBrief.posterRatio,
        visualReferences: w.meetingMaterials?.templateBrief?.visualReferences ?? [],
      },
    });
    const posterPlanBDefaults = emptyPosterPlanB();
    const loadedPosterPlanB: PosterPlanBState = {
      ...posterPlanBDefaults,
      ...w.posterPlanB,
      kvBrief: {
        ...posterPlanBDefaults.kvBrief,
        ...w.posterPlanB?.kvBrief,
        visualReferences: w.posterPlanB?.kvBrief?.visualReferences ?? [],
      },
      kvCandidates: w.posterPlanB?.kvCandidates ?? [],
    };
    setPosterPlanB(loadedPosterPlanB);
    const posterPlanCDefaults = emptyPosterPlanC();
    const loadedPosterPlanC: PosterPlanCState = {
      ...posterPlanCDefaults,
      ...w.posterPlanC,
      kvBrief: {
        ...posterPlanCDefaults.kvBrief,
        ...w.posterPlanC?.kvBrief,
        visualReferences: w.posterPlanC?.kvBrief?.visualReferences ?? [],
      },
      kvCandidates: w.posterPlanC?.kvCandidates ?? [],
    };
    setPosterPlanC(loadedPosterPlanC);
    const loadedPosterRequest =
      loadedPosterPlanB.requests.find(
        (item) => item.id === loadedPosterPlanB.currentRequestId
      ) || null;
    const loadedPosterCRequest =
      loadedPosterPlanC.requests.find(
        (item) => item.id === loadedPosterPlanC.currentRequestId
      ) || null;
    const loadedPosterPreview =
      w.entryContext?.source === 'poster-plan-b' && normalizedState.active === 'visual'
        ? {
            url: loadedPosterRequest?.posterUrl || loadedPosterPlanB.mainKvUrl,
            request: loadedPosterRequest,
            plan: 'B' as const,
          }
        : w.entryContext?.source === 'poster-plan-c' && normalizedState.active === 'visual'
          ? {
              url: loadedPosterCRequest?.posterUrl || loadedPosterPlanC.mainKvUrl,
              request: loadedPosterCRequest,
              plan: 'C' as const,
            }
          : undefined;
    if (loadedPosterPreview?.url) {
      const isPoster = Boolean(loadedPosterPreview.request);
      setWorkspacePreviewMaterial({
        id: -1,
        cat: '生成图片',
        title: loadedPosterPreview.request?.title || '主KV',
        meta: isPoster ? `Plan ${loadedPosterPreview.plan} 海报` : '主KV',
        cms: false,
        def: false,
        addedAt: Date.now(),
        fileName: isPoster ? `plan-${loadedPosterPreview.plan.toLowerCase()}-poster.svg` : 'main-kv.svg',
        contentType: 'image',
        contentUrl: loadedPosterPreview.url,
        mimeType: 'image/svg+xml',
      });
      setPreviewedImageAssetKey(isPoster ? 'poster' : 'kv');
    } else {
      setWorkspacePreviewMaterial(null);
      setPreviewedImageAssetKey(null);
    }
    setImageStudio(normalizeImageStudio(w.imageStudio));
    setVideoStudio(
      w.videoStudio ? { ...emptyVideoStudio(), ...w.videoStudio } : emptyVideoStudio()
    );
    setMeetingInfoDraft(null);
    setAddMeetingSessionOpen(false);
    setMeetingReuploadConfirm(null);
    setMeetingTemplateRefreshConfirmOpen(false);
    setRichTextContent(w.richTextContent ?? '');
    setScriptContent(w.scriptContent ?? '');
    setGeneratedImages(w.generatedImages);
    setGeneratedImageMeta(w.generatedImageMeta ?? w.generatedImages?.map((_, i) => ({
      copyTitle: '综合内容',
      copyIndex: -1,
      imageIndex: i,
    })) ?? []);
    const imgCount = w.generatedImages?.length ?? 0;
    const { origins: loadedOrigins, statuses: loadedStatuses } = alignImageReviewArrays(
      w.generatedImages ?? [],
      w.imageReviewOrigins ?? [],
      w.imageReviewStatuses ?? []
    );
    setImageReviewOrigins(loadedOrigins);
    setImageReviewStatuses(loadedStatuses);
    const loadedPlanBPreviewUrl =
      loadedPosterPreview?.plan === 'B' ? loadedPosterPreview.url : '';
    const loadedPlanBPreviewIndex = loadedPlanBPreviewUrl
      ? (w.generatedImages || []).indexOf(loadedPlanBPreviewUrl)
      : -1;
    setSelectedImages(
      loadedPlanBPreviewIndex >= 0
        ? (w.generatedImages || []).map((_, index) => index === loadedPlanBPreviewIndex)
        : w.selectedImages?.length === imgCount
          ? w.selectedImages
          : imgCount > 0
            ? w.generatedImages.map((_, i) => i === 0)
            : []
    );
    setInsightSummary(w.insightSummary);
    setTopicInsightReportText(w.topicInsightReportText ?? '');
    setHotInsightReport(w.hotInsightReport ?? null);
    setRecommendedTopics(w.recommendedTopics ?? []);
    setLiteratureResults([]);
    setAddedLiteratureIds([]);
    setLiteratureRecommendOpen(false);
    setSelectedTopics(w.selectedTopics);
    setSelectedCopies(w.selectedCopies);
    let revisions = w.copyRevisions || [];
    let revisionBase = w.copyRevisionBase || '';
    const sessionMerged = mergeSessionCopyRevisions(session.id);
    if (sessionMerged.length) {
      revisions = sessionMerged;
      revisionBase = sessionCopyRevisionBase(session.id) || revisionBase;
    }
    setCopyRevisions(
      revisions.length ? normalizeCopyRevisions(revisionBase, revisions) : []
    );
    setCopyRevisionBase(revisionBase);
    const savedProduct = w.selectedProduct ?? null;
    setSelectedProduct(w.entryContext?.source === 'insight'
      ? posterBrandGuideline(savedProduct)?.product ?? savedProduct
      : savedProduct);
    setFlowEntry(
      w.flowEntry ??
        flowEntryFromSource(w.entryContext?.source) ??
        inferFlowEntryFromTabs(normalizedTabs)
    );
    setEntryContext(w.entryContext);
    setPptWizard(w.pptWizard);
    setVideoWizard(w.videoWizard ?? null);
    setVisualWizard(w.visualWizard ?? null);
    setAttachments([]);
    setInputValue('');
    setSelectedPrompt('');
    requestAnimationFrame(() => {
      isHydratingRef.current = false;
    });
  }, []);

  const getActiveCopyBody = useCallback(() => {
    if (scriptContent.trim()) return scriptContent;
    if (teamResult?.after) return teamResult.after;
    const idx = selectedCopies.findIndex(Boolean);
    const copy = copies[idx >= 0 ? idx : 0];
    return copy?.body || '';
  }, [scriptContent, teamResult, selectedCopies, copies]);

  const getSelectedCopyTargets = useCallback(() => {
    return copies
      .map((copy, copyIndex) => ({ copy, copyIndex }))
      .filter(({ copyIndex }) => selectedCopies[copyIndex]);
  }, [copies, selectedCopies]);

  const buildTeamPayload = useCallback(
    (type: TeamContentType) =>
      buildTeamReviewPayload(type, {
        copies,
        selectedCopies,
        getCopyBody: getActiveCopyBody,
        richTextContent,
        scriptContent,
        generatedImages,
        selectedImages,
        videoResult,
        pptOutline,
        pptResult,
      }),
    [
      copies,
      selectedCopies,
      getActiveCopyBody,
      richTextContent,
      scriptContent,
      generatedImages,
      selectedImages,
      videoResult,
      pptOutline,
      pptResult,
    ]
  );

  const resolveTeamReviewType = (text: string, activeTab: TabKey | null): TeamContentType => {
    if (text.includes('图文') || text.includes('富文本')) return 'rich-text';
    if (text.includes('图片') || text.includes('配图') || text.includes('海报')) return 'visual';
    if (text.includes('视频')) {
      if (activeTab === 'video-render') return 'video';
      return 'copy';
    }
    if (text.includes('PPT') || text.includes('ppt')) {
      if (activeTab === 'ppt-design') return 'ppt';
      return 'copy';
    }
    if (activeTab === 'visual') return 'visual';
    if (activeTab === 'video-render') return 'video';
    if (activeTab === 'ppt-design') return 'ppt';
    if (activeTab === 'rich-text') return 'rich-text';
    return 'copy';
  };

  const reviewRisksBeforeNext = (stage: typeof riskStage) => {
    const snap = complianceSnapshotRef.current;
    const locations: typeof riskLocations = [];
    if (stage === 'storyline') {
      for (const hit of complianceHitsInText(snap.storyline)) {
        locations.push({ label: '故事线', quote: hit.quote });
      }
    } else if (snap.promo && stage === 'outline') {
      snap.outline?.chapters.flatMap((chapter) => chapter.pages).forEach((page, i) => {
        for (const hit of complianceHitsInText(page.bullets.join('\n'))) {
          locations.push({ label: `第 ${i+1} 页`, quote: hit.quote, pageId: page.id, pageIndex: i });
        }
      });
    } else if (snap.promo) {
      snap.slides.forEach((slide, i) => {
        for (const hit of complianceHitsForSlide(slide, true, getLang())) {
          locations.push({ label: `第 ${i+1} 页`, quote: hit.quote, pageIndex: i });
        }
      });
    }
    if (!locations.length) return false;
    setRiskLocations(locations);
    setRiskStage(stage);
    return true;
  };

  const dismissRiskReview = () => {
    complianceNextActionRef.current = null;
    complianceNextPassRef.current = false;
    setComplianceNextOpen(false);
  };

  const locateFirstRisk = () => {
    dismissRiskReview();
    const hit = riskLocations[0];
    if (!hit) return;
    if (riskStage === 'ppt') setCreatorPptPageIndex(hit.pageIndex ?? 0);
    requestAnimationFrame(() => {
      const row = hit.pageId ? document.querySelector<HTMLElement>(`[data-outline-page="${CSS.escape(hit.pageId)}"]`) : null;
      row?.querySelector<HTMLButtonElement>('button[aria-label="展开本页"]')?.click();
      requestAnimationFrame(() => {
        const target = riskStage === 'ppt' ? document.querySelector<HTMLButtonElement>('[data-open-slide-risk]') :
          (row || document).querySelector<HTMLButtonElement>('.storyline-flag');
        target?.scrollIntoView({ block: 'nearest' });
        target?.focus();
        if (target?.getAttribute('aria-expanded') === 'false') target.click();
      });
    });
  };

  const openTeamReview = useCallback(
    (
      type: TeamContentType,
      posterPlanBRequestId?: string,
      posterPlanCRequestId?: string
    ) => {
      if (!teamReviewSupported(type, stateRef.current.active)) {
        toast('请先在「视频生成」中生成视频后再提交团队意见收集');
        return;
      }
      if (type === 'visual' && generatedImages.length === 0) {
        toast('请先生成图片后再提交团队意见收集');
        return;
      }
      const payload = buildTeamPayload(type);
      if (!payload) {
        toast(`请先生成${TEAM_CONTENT_LABELS[type]}后再提交团队意见收集`);
        return;
      }
      if (
        type === 'ppt' &&
        stateRef.current.active === 'ppt-design' &&
        !skipComplianceNextRef.current &&
        reviewRisksBeforeNext('ppt')
      ) {
        complianceNextActionRef.current = () => {
          skipComplianceNextRef.current = true;
          try {
            openTeamReviewRef.current(type, posterPlanBRequestId, posterPlanCRequestId);
          } finally {
            skipComplianceNextRef.current = false;
          }
        };
        setComplianceNextOpen(true);
        return;
      }
      setTeamReviewTarget(type);
      setTeamReviewPosterPlanBRequestId(posterPlanBRequestId || null);
      setTeamReviewPosterPlanCRequestId(posterPlanCRequestId || null);
      setTeamAssigneeRoles([]);
      setShowTeamModal(true);
    },
    [buildTeamPayload, generatedImages]
  );
  openTeamReviewRef.current = openTeamReview;

  const toggleTeamAssigneeRole = (role: 'medical' | 'marketing') => {
    setTeamAssigneeRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const setAllTeamAssigneeRoles = (checked: boolean) => {
    setTeamAssigneeRoles(checked ? ['medical', 'marketing'] : []);
  };

  const buildContentBrief = useCallback(
    (userNote = '') => {
      const copy = getActiveCopyBody();
      if (copy.trim().length > 20) {
        return { brief: userNote ? `${copy}\n\n补充要求：${userNote}` : copy, sufficient: true };
      }
      const topicStr = topics
        .filter((_, i) => selectedTopics[i] !== false)
        .map((t) => t.title)
        .filter(Boolean)
        .join('；');
      if (topicStr) {
        const brief = `主题方向：${topicStr}${userNote ? `\n要求：${userNote}` : ''}`;
        return { brief, sufficient: true };
      }
      const recentUser = messages
        .filter((m) => m.role === 'user')
        .slice(-4)
        .map((m) => m.html.replace(/<[^>]+>/g, ''))
        .join('\n');
      const mats = library
        .filter((m) => isMaterialUsable(m))
        .map((m) => `[${m.cat}] ${m.title}`)
        .join('\n');
      const brief = [userNote, recentUser, mats ? `引用素材：\n${mats}` : '']
        .filter(Boolean)
        .join('\n\n');
      const sufficient = brief.trim().length >= 24;
      return {
        brief: sufficient ? brief : brief || '肾脏健康疾病教育｜小红书公众渠道',
        sufficient: sufficient || brief.trim().length >= 12,
      };
    },
    [getActiveCopyBody, topics, selectedTopics, messages, library]
  );

  const getRecentUserContext = useCallback(
    (extra = '') => {
      const fromMsgs = messages
        .filter((m) => m.role === 'user')
        .slice(-6)
        .map((m) => m.html.replace(/<[^>]+>/g, ''))
        .join('\n');
      return [fromMsgs, extra].filter(Boolean).join('\n');
    },
    [messages]
  );

  const guideForMoreInfo = (taskLabel: string, userNote = '') => {
    const context = getRecentUserContext(userNote);
    const analysis = analyzeBrief(context);
    const missing: string[] = [];
    if (taskLabel.includes('PPT')) {
      missing.push(...getMissingForPpt(context));
    } else if (!analysis.isSubstantial) {
      if (!analysis.audience) missing.push('受众');
      if (!analysis.channel && !context.includes('渠道')) missing.push('渠道或用途');
    }
    const guide = guideMissingFields(taskLabel, missing);
    addMsg('ai', guide.html, 'DeepSeek-V3.1', guide.chips);
  };

  const showFlexibleWorkflowGuide = () => {
    const guide = guideFlexibleWorkflow();
    addMsg('ai', guide.html, 'DeepSeek-V3.1', guide.chips);
  };

  const dispatchUserIntent = (text: string, skipUserMsg = false) => {
    const lower = text.toLowerCase();
    if (/自由探索|随便看看|还没想好|不知道做什么/.test(text)) {
      showFlexibleWorkflowGuide();
      return;
    }
    if (/标准流程|完整流程|从洞察开始/.test(text)) {
      runInsight(text, { skipUserMsg });
      return;
    }
    if (/直接生成PPT|直接做PPT/i.test(text)) {
      startPptFlow(text, { skipUserMsg, path: 'direct' });
      return;
    }
    if (/直接生成视频|直接做视频/.test(text)) {
      if (entryContext?.source === 'more') {
        const action = matchVideoStudioCommand(text) || { type: 'generateClips' as const };
        applyVideoStudioAction(action);
        return;
      }
      startVideoFlow(text, { skipUserMsg });
      return;
    }
    if (/先大纲后PPT|先大纲后生成PPT/i.test(text)) {
      startPptFlow(text, { skipUserMsg, path: 'outline' });
      return;
    }
    if (isStartAction(text) || text.includes('开始生成')) {
      if (isPptEntryIntent(entryContext) || text.includes('PPT') || text.includes('ppt')) {
        startPptFlow(text, { skipUserMsg });
        return;
      }
      if (isInsightQuickAction(text) || entryContext?.intent === 'insight' || text.includes('洞察')) {
        if (omitsTopicInsight(flowEntry, entryContext?.source)) {
          toast('病例内容与学术证据解读不包含话题洞察步骤');
          return;
        }
        runInsight(text, { skipUserMsg });
        return;
      }
      if (entryContext?.intent === 'copy' || text.includes('文案')) {
        runCopy(text, { skipUserMsg });
        return;
      }
      if (isVisualEntryIntent(entryContext) || text.includes('配图') || text.includes('图片')) {
        startVisualFlow(text, { skipUserMsg });
        return;
      }
      if (entryContext?.intent === 'video' || text.includes('视频')) {
        if (entryContext?.source === 'more') {
          const action = matchVideoStudioCommand(text);
          if (action) applyVideoStudioAction(action);
          return;
        }
        startVideoFlow(text, { skipUserMsg });
        return;
      }
    }
    if (isTopicInsightAgentIntent(text)) {
      runTopicInsightAgent(text, { skipUserMsg });
      return;
    }
    if (isInsightQuickAction(text)) {
      runTopicInsightAgent(text, { skipUserMsg });
      return;
    }
    if ((text.includes('话题') || lower.includes('topic')) && text.includes('洞察')) {
      runTopicInsightAgent(text, { skipUserMsg });
    } else if (text.includes('文案') || lower.includes('copy')) {
      runCopy(text, { skipUserMsg });
    } else if (text.includes('团队') && text.includes('修改')) {
      if (text.includes('整合') || text.includes('反馈')) {
        runTeam({ skipUserMsg, feedback: text });
      } else {
        openTeamReview(resolveTeamReviewType(text, stateRef.current.active));
      }
    } else if (
      text.includes('图片') ||
      text.includes('配图') ||
      text.includes('海报') ||
      lower.includes('image') ||
      lower.includes('visual')
    ) {
      startVisualFlow(text, { skipUserMsg });
    } else if (text.includes('视频') || lower.includes('video')) {
      if (entryContext?.source === 'more') {
        const action = matchVideoStudioCommand(text);
        if (action) applyVideoStudioAction(action);
      } else {
        startVideoFlow(text, { skipUserMsg });
      }
    } else if (text.includes('PPT') || text.includes('ppt')) {
      startPptFlow(text, { skipUserMsg });
    } else if (text.includes('Veeva') || text.includes('veeva') || text.includes('审批') || text.includes('提交')) {
      runSubmit({ skipUserMsg });
    } else {
      void runWithAi('正在思考', async () => {
        const history = messages.map((m) => ({
          role: m.role,
          content: m.html.replace(/<[^>]+>/g, ''),
        }));
        const { reply } = await api.chat(library, history, text);
        addMsg('ai', reply.replace(/\n/g, '<br>'), 'DeepSeek-V3.1', nextPrompts());
      });
    }
  };

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages]);

  const toast = (text: string) => {
    setToastText(text);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 1800);
  };

  const closeTransientInteractionLayers = useCallback(() => {
    setDrawerOpen(false);
    setEditorSrc('');
    setEditorSvg(undefined);
    setEditorTarget(null);
    setPickerOpen(false);
    setPreviewMaterial(null);
    setShowModal(false);
    setShowCopyEditModal(false);
    setShowTeamModal(false);
    setTeamReviewPosterPlanBRequestId(null);
    setTeamReviewPosterPlanCRequestId(null);
    setTeamAssigneeRoles([]);
    setDeleteConfirm(null);
    setImageTemplateModal(null);
    setShowVideoScriptEditModal(false);
    setVideoScriptEditTargetId(null);
  }, []);

  const stopDemoScriptPlayback = useCallback(() => {
    demoTimersRef.current.forEach((timer) => clearTimeout(timer));
    demoTimersRef.current = [];
    setMessages((prev) => prev.filter((m) => !m.loading));
    setIsGenerating(false);
    setDemoScriptStep('idle');
  }, []);

  const goToHome = useCallback(() => {
    stopDemoScriptPlayback();
    closeTransientInteractionLayers();
    setCurrentScreen('home');
  }, [closeTransientInteractionLayers, stopDemoScriptPlayback]);

  const openSession = useCallback(
    (id: string) => {
      stopDemoScriptPlayback();
      closeTransientInteractionLayers();
      const session = getSession(id);
      if (!session) {
        toast('会话不存在或已被删除');
        refreshSessionList();
        return;
      }
      setActiveProjectId(session.projectId ?? null);
      setComposerIntake(false);
      setComposerScene(null);
      setComposerFormat(null);
      setPreviewChatSwapped(false);
      setComposerEntry(false);
      setPreviewPanelOpen(true);
      setCurrentScreen('workspace');
      loadSessionIntoApp(session);
    },
    [closeTransientInteractionLayers, loadSessionIntoApp, refreshSessionList, stopDemoScriptPlayback]
  );

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeTransientInteractionLayers();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [closeTransientInteractionLayers]);

  const handleDeleteSession = () => {
    if (!deleteConfirm) return;
    const { id } = deleteConfirm;
    if (id === STORYLINE_DEMO_SESSION_ID) {
      setDeleteConfirm(null);
      toast('这是演示任务，会保留在历史列表中');
      return;
    }
    if (getSession(id)?.workspace.imageStudio) {
      void removeDocument(id).catch(()=>toast('本地素材清理失败。'));
    }
    deleteSession(id);
    if (currentSessionId === id) {
      setCurrentSessionId(null);
      setCurrentScreen('home');
    }
    refreshSessionList();
    setDeleteConfirm(null);
    toast('对话已删除');
  };

  const commitTitleEdit = () => {
    setIsEditingTitle(false);
    setTitleLocked(true);
    if (currentSessionId) autoTitleSessionRef.current = currentSessionId;
    const trimmed = taskTitle.trim() || DEFAULT_SESSION_TITLE;
    setTaskTitle(trimmed);
  };

  const applyAutoSessionTitle = (title: string, sessionId: string) => {
    if (autoTitleSessionRef.current === sessionId) return;
    setTaskTitle(title);
    setTitleLocked(true);
    autoTitleSessionRef.current = sessionId;
  };

  useEffect(() => {
    seedReviewTasksIfEmpty();
    setReviewTasks(loadReviewTasks());
    setSessions(seedSessionsIfEmpty());
  }, []);

  useEffect(() => {
    const syncReviewTasks = () => setReviewTasks(loadReviewTasks());
    window.addEventListener('focus', syncReviewTasks);
    window.addEventListener('storage', syncReviewTasks);
    return () => {
      window.removeEventListener('focus', syncReviewTasks);
      window.removeEventListener('storage', syncReviewTasks);
    };
  }, []);

  useEffect(() => {
    if (!activeReviewTaskId) return;
    const task = reviewTasks.find((item) => item.id === activeReviewTaskId);
    if (!task || !isCommentableContentType(task.contentType)) return;
    setReviewPptNotes(
      (task.pptComments || []).reduce<Record<number, PptReviewComment[]>>((grouped, comment) => {
        grouped[comment.pageIndex] = [...(grouped[comment.pageIndex] || []), comment];
        return grouped;
      }, {})
    );
  }, [activeReviewTaskId, reviewTasks]);

  const refreshReviewTasks = useCallback(() => {
    setReviewTasks(loadReviewTasks());
  }, []);

  const handleRoleChange = (role: UserRole) => {
    setUserRole(role);
    saveUserRole(role);
    setActiveReviewTaskId(null);
    setCreatorRightTab('ai');
    setHomeHistoryTab(isReviewerRole(role) ? 'collect' : 'generate');
    refreshReviewTasks();
    if (role === 'ops') {
      if (currentSessionId && (copies.length > 0 || copyRevisions.length > 0)) {
        setPreviewPanelOpen(false);
        setCurrentScreen('workspace');
        setState((prev) => ({
          ...prev,
          active: 'copy',
          tabs: prev.tabs.includes('copy') ? prev.tabs : ['copy', ...prev.tabs],
        }));
      } else {
        setCurrentScreen('home');
      }
    }
  };

  const handleLogin = (role: UserRole) => {
    setSignedIn(true);
    setSignedInState(true);
    setUserRole(role);
    saveUserRole(role);
    setActiveReviewTaskId(null);
    setCreatorRightTab('ai');
    setHomeHistoryTab(isReviewerRole(role) ? 'collect' : 'generate');
    refreshReviewTasks();
    setCurrentScreen('home');
    toast(`已登录「${ACCOUNT_PROFILES[role].name} · ${ACCOUNT_PROFILES[role].dept}」`);
  };

  const confirmLogout = () => {
    setSignedIn(false);
    setSignedInState(false);
    setActiveReviewTaskId(null);
    setCurrentScreen('home');
    toast('已登出当前账号');
  };

  useEffect(() => {
    persistCurrentSession();
  }, [persistCurrentSession]);

  useEffect(() => {
    if (!currentSessionId || titleLocked || isHydratingRef.current) return;
    if (entryContext?.source === 'insight') return;
    if (autoTitleSessionRef.current === currentSessionId) return;
    const hasUser = messages.some((m) => m.role === 'user');
    const ready = hasUser && (messages.length >= 2 || state.tabs.length > 0);
    if (!ready) return;

    const sessionId = currentSessionId;
    const timer = setTimeout(() => {
      if (entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT') {
        const demoTitle = [selectedProduct?.name, contentBrief?.scenario, '演示文稿'].filter(Boolean).join(' · ');
        applyAutoSessionTitle(demoTitle, sessionId);
        return;
      }
      void (async () => {
        if (autoTitleSessionRef.current === sessionId) return;
        try {
          const payload = messages.slice(-12).map((m) => ({
            role: m.role,
            content: m.html.replace(/<[^>]+>/g, ''),
          }));
          const { title } = await api.generateSessionTitle(payload);
          if (title && currentSessionId === sessionId) {
            applyAutoSessionTitle(title, sessionId);
          }
        } catch {
          if (currentSessionId === sessionId && autoTitleSessionRef.current !== sessionId) {
            applyAutoSessionTitle(fallbackSessionTitle(messages), sessionId);
          }
        }
      })();
    }, 2200);

    return () => clearTimeout(timer);
    // 仅在新对话首次满足条件时命名一次；后续 messages 变化不再触发
    // eslint-disable-next-line react-hooks/exhaustive-deps -- titleLocked / ref 负责阻断重复命名
  }, [messages.length, state.tabs.length, currentSessionId, titleLocked, entryContext?.source,
    entryContext?.productFormat, selectedProduct?.name, contentBrief?.scenario]);

  const deleteKnowledgeItem = async (id: number) => {
    const item = library.find((entry) => entry.id === id);
    if (item && (item.posterProductId || !initialLibrary.some(seed => seed.id === item.id))) {
      try { await removeFavorite(item); }
      catch { toast('未能移除本地收藏，请重试。'); return; }
    }
    if (item?.contentUrl?.startsWith('blob:')) URL.revokeObjectURL(item.contentUrl);
    setLibrary((prev) => prev.filter((entry) => entry.id !== id));
    setLibSelectedIds((prev) => prev.filter((selectedId) => selectedId !== id));
    if (previewMaterial?.id === id) setPreviewMaterial(null);
    if (workspacePreviewMaterial?.id === id) setWorkspacePreviewMaterial(null);
    toast(item ? `已移除收藏「${item.title}」` : '已移除收藏');
  };

  const addPersonalKbFromCms = (item: PersonalKbCmsItem, brand: ContentBrand = currentBrand) => {
    const now = Date.now();
    const libraryItem: LibraryItem = {
      id: now,
      cat: UNCLASSIFIED_CATEGORY,
      title: item.title,
      meta: `CMS · ${item.status} · ${item.format}`,
      cms: true,
      def: false,
      referenced: false,
      brand,
      addedAt: now,
      fileName: `${item.title}.${item.format.toLowerCase()}`,
      validUntil: item.validUntil,
      ...buildPreviewFieldsFromTitle(item.title, true),
    };
    setLibrary((prev) => [libraryItem, ...prev.filter((entry) => !entry.cms || entry.title !== item.title || entry.brand !== brand)]);
    void saveFavorite(libraryItem).catch(() => toast('当前浏览器无法保存收藏，刷新后可能丢失。'));
    const expired = Boolean(item.validUntil && new Date(`${item.validUntil}T23:59:59.999`).getTime() < Date.now());
    toast(expired ? `「${item.title}」已从 CMS 添加（已过期）` : `「${item.title}」已从 CMS 添加到个人收藏夹`);
  };

  const addPersonalKbFromLocal = async (
    file: File,
    brand: ContentBrand = currentBrand
  ): Promise<string | null> => {
    const result = await validateKnowledgeFile(file, 'personal');
    if (typeof result === 'string') return result;
    const now = Date.now();
    const preview = await readFileForPreview(file);
    const thumbnailUrl = /\.pptx$/i.test(file.name) ? await presentationCover(file, result.pptxEntries).catch(() => undefined) : undefined;
    const text = result.pptxEntries ? presentationText(result.pptxEntries)
      : /\.docx$/i.test(file.name) ? await readDocument(file).catch(() => '') : '';
    if (text) preview.contentText = text;
    const libraryItem: LibraryItem = {
      thumbnailUrl,
      id: now,
      cat: UNCLASSIFIED_CATEGORY,
      title: result.title,
      meta: `本地上传 · ${result.format} · ${(file.size / 1024).toFixed(0)}KB`,
      cms: false,
      def: false,
      referenced: false,
      brand,
      addedAt: now,
      fileName: file.name,
      ...preview,
    };
    try { await saveFavorite(libraryItem); }
    catch { return '保存失败，请检查浏览器存储空间后重试。'; }
    setLibrary((prev) => [libraryItem, ...prev]);
    toast(`「${result.title}」已上传到个人收藏夹`);
    return null;
  };

  const startFromHome = (
    ctx: HomeEntryContext,
    prompt = '',
    opts?: { silent?: boolean; attachedMaterials?: LibraryItem[]; composerIntake?: boolean }
  ) => {
    setComposerIntake(false);
    setComposerScene(null);
    setComposerFormat(null);
    setDeckCreateMode('new');
    const trimmed = prompt.trim();
    composerSeedPromptRef.current = opts?.composerIntake ? trimmed : '';
    setPreviewChatSwapped(false);
    setComposerEntry(Boolean(opts?.composerIntake));
    setContextPanelOpen(!opts?.composerIntake);
    setChatPanelOpen(true);
    setPreviewPanelOpen(!opts?.composerIntake);
    setCurrentScreen('workspace');
    reset('', opts?.composerIntake ? { intent: 'general' } : ctx, {
      ...(trimmed ? { homeDraft: trimmed } : {}),
      ...(opts?.attachedMaterials?.length ? { attachedMaterials: opts.attachedMaterials } : {}),
      ...(opts?.silent ? { silent: true } : {}),
      ...(opts?.composerIntake ? { composerIntake: true } : {}),
    });
    if (!opts?.composerIntake) return;
    setComposerIntake(true);
    if (!opts.attachedMaterials?.length) return;
    let nextId = Date.now();
    const copies = opts.attachedMaterials.map((item) => ({
      ...item,
      id: ++nextId,
      cat: UNCLASSIFIED_CATEGORY,
      referenced: true,
      def: false,
    }));
    setLibrary((prev) => [...copies, ...prev]);
  };

  const submitHomeComposer = (override?: {
    sceneId: HomeSceneFilter;
    formatId: HomeFormatFilter;
    entryLabel?: string;
  }) => {
    const sceneId = override?.sceneId ?? 'all';
    const formatId = override?.formatId ?? 'all';
    const sceneLabel = HOME_SCENE_FILTERS.find((item) => item.id === sceneId)?.label;
    const formatLabel = HOME_FORMAT_FILTERS.find((item) => item.id === formatId)?.label;
    const note = [
      homePromoDraft.trim(),
      sceneId !== 'all' && sceneLabel ? `应用场景：${sceneLabel}` : '',
      formatId !== 'all' && formatLabel ? `产物格式：${formatLabel}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const materials = homePromoAttachments;
    setHomeAgentIntent(null);
    setHomePromoDraft('');
    setHomePromoAttachments([]);
    if (sceneId === 'poster-plan') {
      startFromHome({ intent: 'visual', source: 'insight', entryLabel: '海报' }, '', { attachedMaterials: materials });
      setProductPickerOpen(true);
      if (homePromoDraft.trim()) setInputValue(homePromoDraft.trim());
      return;
    }
    startFromHome({ intent: 'general' }, note, { attachedMaterials: materials, composerIntake: true });
  };

  /** 首页模板已选产品和场景时，直接进入对应流程并预填任务提案，跳过创建任务与收起面板。 */
  const launchFromHomeTemplate = (payload: HomeTemplateSubmit, product: TaskProduct) => {
    const launch = resolveTemplateLaunch(payload.templateId, payload.scene);
    const template = findPromptTemplate(payload.templateId);
    if (!launch || !template) {
      setPendingHomeComposer(true);
      setProductPickerOpen(true);
      return;
    }
    const extra = payload.extra?.trim() || '';
    const templateValues =
      payload.templateId === 'deck'
        ? {
            product: product.id,
            direction: payload.scene,
            briefScene: payload.briefScene || BRIEF_SCENE_OTHER,
          }
        : { product: product.id, scene: payload.scene };
    const note = composeTemplateText(template, templateValues, extra);

    const deckBriefScene = payload.templateId === 'deck' ? payload.briefScene?.trim() : '';
    const brief =
      payload.templateId === 'deck' && deckBriefScene
        ? deckBriefScene === BRIEF_SCENE_OTHER
          ? { ...emptyContentBrief(), format: 'PPT' }
          : briefFromScenarioPreset(deckBriefScene, { ...emptyContentBrief(), format: 'PPT' })
        : briefFromTemplate(launch, product, extra);

    const materials = homePromoAttachments;
    const category = composerMaterialCategory(launch.source);
    const enterBriefDirectly = Boolean(payload.templateId === 'deck' && deckBriefScene);

    setPendingHomeComposer(false);
    setProductPickerOpen(false);
    setHomeAgentIntent(null);
    setHomePromoDraft('');
    setHomePromoAttachments([]);

    startFromHome(
      {
        intent: launch.intent,
        source: launch.source,
        productFormat: launch.productFormat,
        entryLabel: launch.entryLabel,
      },
      note,
      { silent: true, attachedMaterials: materials }
    );

    setSelectedProduct(product);
    setComposerIntake(false);
    setComposerEntry(false);
    setComposerScene(launch.source);
    setComposerFormat(launch.format);
    setContextPanelOpen(true);
    setPreviewPanelOpen(true);
    setPreviewChatSwapped(false);
    if (launch.source !== 'insight') {
      setContentBrief(brief);
      syncBriefToLibrary(brief, launch.source);
    }

    if (enterBriefDirectly) {
      setFlowEntry('brief');
      setState({
        ...emptyWorkspaceState(),
        tabs: ['brief'],
        active: 'brief',
        brief: true,
      });
      setTaskTitle(
        `${product.name}·${deckBriefScene === BRIEF_SCENE_OTHER ? launch.entryLabel : deckBriefScene}`
      );
      setTitleLocked(true);
    } else if (launch.source === 'insight') {
      setImageStudio(emptyImageStudio());
      setFlowEntry(null);
      setState({ ...emptyWorkspaceState(), active: null });
      setTaskTitle(`${product.name}·海报`);
    } else if (launch.source === 'poster') {
      setFlowEntry('conferencePoster');
      setMeetingMaterials(emptyMeetingMaterials());
      setState({
        ...emptyWorkspaceState(),
        tabs: ['brief'],
        active: 'brief',
        brief: true,
      });
      setTaskTitle(`${product.name}·会议物料`);
    } else if (launch.source === 'poster-plan-b') {
      setFlowEntry('posterPlanB');
      setPosterPlanB(emptyPosterPlanB());
      setState({
        ...emptyWorkspaceState(),
        tabs: ['brief'],
        active: 'brief',
        brief: true,
      });
      setTaskTitle(`${product.name}·系列海报`);
    } else if (launch.source === 'more') {
      setFlowEntry('video');
      setVideoStudio(emptyVideoStudio(product.name));
      setState({ ...emptyWorkspaceState(), active: null, videoBrief: false });
      setTaskTitle(`${product.name}·${launch.entryLabel}`);
    } else {
      setFlowEntry('brief');
      setState({
        ...emptyWorkspaceState(),
        tabs: ['brief'],
        active: 'brief',
        brief: true,
      });
      setTaskTitle(`${product.name}·${launch.entryLabel}`);
      if (launch.productFormat === 'PPT') {
        setTitleLocked(true);
      }
    }

    if (materials.length) {
      let nextId = Date.now();
      setLibrary((prev) => [
        ...materials.map((item) => ({
          ...item,
          id: ++nextId,
          cat: category,
          referenced: true,
          def: false,
        })),
        ...prev,
      ]);
    }

    addMsg('user', note, selectedModel);
    addMsg(
      'ai',
      launch.source === 'insight'
        ? '已进入海报工作台。可直接描述主题、文案和风格，默认生成 1 张竖版 3:4 海报。选中图片后可继续修改。'
        : enterBriefDirectly
        ? deckBriefScene === BRIEF_SCENE_OTHER
          ? `已打开空白任务提案（方向：${launch.sceneLabel}）。可自行填写后继续。`
          : `已按场景「${deckBriefScene}」预填任务提案（方向：${launch.sceneLabel}），可直接修改后继续。`
        : `已按「${launch.sceneLabel} · ${launch.formatLabel}」打开流程，素材栏已展开。任务提案已根据你的描述预填，可直接修改后继续。`,
      '本地 Mock'
    );
    toast(`已选择产品「${product.name}」`);
  };

  const requestHomeComposer = (payload?: HomeTemplateSubmit | string) => {
    const submit =
      typeof payload === 'string'
        ? { productId: payload, templateId: '', scene: '' }
        : payload;
    const products = submit?.templateId === 'image' ? POSTER_TASK_PRODUCTS : BAYER_WH_PRODUCTS;
    const product = submit?.productId
      ? products.find((item) => item.id === submit.productId)
      : undefined;

    if (product && submit?.templateId && submit.scene) {
      if (submit.templateId === 'deck' && !submit.briefScene) {
        toast('请先选择场景');
        return;
      }
      launchFromHomeTemplate(
        {
          productId: product.id,
          templateId: submit.templateId,
          scene: submit.scene,
          briefScene: submit.briefScene,
          extra: submit.extra,
        },
        product
      );
      return;
    }

    if (product) {
      // 只有产品、没有完整场景时，仍走对话确认场景。
      setPendingHomeComposer(false);
      setProductPickerOpen(false);
      submitHomeComposer({ sceneId: 'all', formatId: 'all' });
      setSelectedProduct(product);
      toast(`已选择产品「${product.name}」`);
      return;
    }

    setPendingHomeComposer(true);
    setProductPickerOpen(true);
  };

  const newTask = (
    _prompt = '',
    intent: HomeEntryIntent = 'general',
    source?: HomeEntryContext['source'],
    extras?: { productFormat?: ProductFormat; entryLabel?: string }
  ) => {
    const nextSource = source === 'poster-plan-c' || source === 'poster-plan-b' ? 'insight' : source;
    startFromHome(
      {
        intent,
        source: nextSource,
        productFormat: extras?.productFormat,
        entryLabel: nextSource === 'insight' ? '海报' : extras?.entryLabel,
      },
      ''
    );
    setProductPickerOpen(true);
  };

  const confirmTaskProduct = (product: TaskProduct) => {
    if (pendingHomeComposer) {
      setPendingHomeComposer(false);
      setProductPickerOpen(false);
      submitHomeComposer({ sceneId: 'all', formatId: 'all' });
      setSelectedProduct(product);
      toast(`已选择产品「${product.name}」`);
      return;
    }
    setSelectedProduct(product);
    setProductPickerOpen(false);
    toast(`已选择产品「${product.name}」`);
    if (entryContext?.source === 'insight') {
      setImageStudio(emptyImageStudio());
      setTaskTitle(`${product.name}·海报`);
    } else if (entryContext?.intent === 'insight') {
      setFlowEntry('insight');
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('insight') ? prev.tabs : [...prev.tabs, 'insight'],
        active: 'insight',
        insight: true,
      }));
      const label = entryContext?.entryLabel?.trim();
      setTaskTitle(label ? `${product.name}·${label}` : `${product.name}·话题洞察`);
    } else if (entryContext?.source === 'poster') {
      setFlowEntry('conferencePoster');
      setMeetingMaterials(emptyMeetingMaterials());
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('brief') ? prev.tabs : [...prev.tabs, 'brief'],
        active: 'brief',
        brief: true,
      }));
      setTaskTitle(`${product.name}·会议物料`);
    } else if (entryContext?.source === 'poster-plan-b') {
      setFlowEntry('posterPlanB');
      setPosterPlanB(emptyPosterPlanB());
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('brief') ? prev.tabs : [...prev.tabs, 'brief'],
        active: 'brief',
        brief: true,
      }));
      setTaskTitle(`${product.name}·系列海报`);
    } else if (entryContext?.source === 'poster-plan-c') {
      setFlowEntry(null);
      setPosterPlanC(emptyPosterPlanC());
      setMeetingMaterials((prev) => ({
        ...prev,
        taskProposal: emptyMeetingTaskProposal(product.name),
      }));
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('brief') ? prev.tabs : [...prev.tabs, 'brief'],
        active: 'brief',
        brief: true,
        posterPlanC: false,
      }));
      setTaskTitle(`${product.name}·海报生成 Plan C`);
    } else if (entryContext?.source === 'case' && entryContext.entryLabel) {
      setTaskTitle(`${product.name}·${entryContext.entryLabel}`);
    } else if (entryContext?.source === 'evidence' && entryContext.entryLabel) {
      setTaskTitle(`${product.name}·${entryContext.entryLabel}`);
    } else if (entryContext?.source === 'promo' && entryContext.entryLabel) {
      setTaskTitle(`${product.name}·${entryContext.entryLabel}`);
      if ((entryContext.productFormat || 'PPT') === 'PPT') {
        setTitleLocked(true);
        if (currentSessionId) autoTitleSessionRef.current = currentSessionId;
      }
    } else if (entryContext?.source === 'more' || entryContext?.intent === 'video') {
      setFlowEntry('video');
      setVideoStudio(emptyVideoStudio(product.name));
      setState((prev) => ({
        ...prev,
        active: null,
        videoBrief: false,
      }));
      const vLabel = entryContext?.entryLabel?.trim();
      if (vLabel) {
        setTaskTitle(`${product.name}·${vLabel}`);
      } else {
        setTaskTitle(`${product.name}·糖尿病患者如何健康饮食`);
      }
    }
  };

  const cancelTaskProduct = () => {
    if (pendingHomeComposer) {
      setPendingHomeComposer(false);
      setProductPickerOpen(false);
      return;
    }
    setProductPickerOpen(false);
    setSelectedProduct(null);
    goToHome();
  };

  const createNewContentFromHome = () => {
    setCreationMethodOpen(false);
    setHomeAgentIntent(null);
    setWorkspacePreviewMaterial(null);
    setInputValue('');
    newTask('', 'general');
  };

  const openCmsFileFromHome = () => {
    setCreationMethodOpen(false);
    setOpenPickedMaterialInPreview(true);
    openMaterialPicker('workspace', '参考知识', 'cms');
  };

  const showLocalMockPptPreview = (fileName: string) => {
    setCreationMethodOpen(false);
    const text = inputValue.trim();
    setHomeAgentIntent(null);
    if (currentScreen !== 'workspace' || !currentSessionId) {
      startFromHome({ intent: 'ppt' }, text, { silent: true });
    }
    setWorkspacePreviewMaterial(null);
    const mockOutline = pptOutlineForLang(getLang());
    setPptOutline(mockOutline);
    setPptVersions([pptWithLangNotes(WORKSPACE_MOCK_PPT)]);
    setSelectedPptVersionId(WORKSPACE_MOCK_PPT.id);
    setPptResult({
      title: WORKSPACE_MOCK_PPT.name,
      slides: stampSlidesWithOutlinePageIds(pptWithLangNotes(WORKSPACE_MOCK_PPT).slides, mockOutline),
    });
    setPptOutlineGenSnapshot(captureOutlineGenSnapshot(mockOutline, selectedPptTemplateId));
    seedPptVersionMocks();
    setState({
      ...emptyWorkspaceState(),
      tabs: ['ppt-design'],
      active: 'ppt-design',
      pptOutline: true,
      pptDesign: true,
    });
    addMsg(
      'ai',
      `已打开本地文件「${fileName}」，中间区域已展示内置 Mock PPT，共 ${WORKSPACE_MOCK_PPT.slides.length} 页。`,
      '本地 Mock'
    );
  };

  const handleCreationFileSelected = (file: File) => {
    setDeckCreateMode('edit');
    showLocalMockPptPreview(file.name);
    const now = Date.now();
    const item: LibraryItem = {
      id: now,
      cat: '参考知识',
      title: file.name,
      meta: `本地文件 · ${(file.size / 1024).toFixed(0)}KB · 使用内置 PPT 预览`,
      cms: false,
      def: false,
      referenced: true,
      addedAt: now,
      fileName: file.name,
      contentType: 'text',
      contentText: `已选择本地文件「${file.name}」。当前演示环境统一使用内置 Mock PPT 进行预览。`,
      mimeType: file.type,
    };
    setLibrary((prev) => [item, ...prev]);
    toast(`已打开「${file.name}」并展示内置 PPT`);
  };

  const handleDeckCreateModeChange = (mode: DeckCreateMode) => {
    setDeckCreateMode(mode);
    if (mode !== 'new') return;
    setState((prev) => {
      const tabs = prev.tabs.includes('brief') ? prev.tabs : (['brief', ...prev.tabs] as typeof prev.tabs);
      return { ...prev, tabs, active: 'brief' };
    });
  };

  const openExistingTask = (sessionId = DEMO_SESSION_ID) => {
    openSession(sessionId);
  };

  const getComposerPlaceholder = () => {
    if (workspaceElementSel) {
      const scopeHint = promptEditScope === 'page' ? '仅当前页' : '全部页面同款元素';
      return workspaceElementSel.isText
        ? `修改「${workspaceElementSel.label}」（${scopeHint}）：例如改成「核心信息」、字号加大…`
        : `修改「${workspaceElementSel.label}」（${scopeHint}）：例如换成绿色、缩小一点…`;
    }
    if (entryContext?.source === 'insight') {
      if (imageStudio.selectedIds.length > 1) return `已选中 ${imageStudio.selectedIds.length} 张图片，可以描述如何组合、修改或参考这些图片。`;
      return imageStudio.selectedIds.length
        ? '可以问「这张图的配色怎么样」，也可以直接说要改哪里…'
        : '和千问聊聊创意，或直接说「生成两张冬日主题海报」…';
    }
    const isPosterWorkspace =
      flowEntry === 'conferencePoster' || entryContext?.source === 'poster';
    const isPosterPlanBWorkspace =
      flowEntry === 'posterPlanB' || entryContext?.source === 'poster-plan-b';
    const isPosterPlanCWorkspace =
      flowEntry === 'posterPlanCKv' ||
      flowEntry === 'posterPlanCDirect' ||
      entryContext?.source === 'poster-plan-c' ||
      posterPlanC.route !== 'pending';
    if (promptEditScope === 'page') {
      if (longImageOutline && state.active === 'visual') {
        return '针对当前长图说明要改什么…';
      }
      if (isPosterWorkspace) {
        if (state.active === 'meeting-templates') return '输入「新增场次」，或继续生成海报模板 / 串场PPT模板…';
        if (state.active === 'meeting-sessions') return '可输入「上传会议信息」「生成会议海报」或「生成会议串场PPT」…';
        if (previewedImageAssetKey === 'kv') return '确认主KV后输入「生成会议模板」继续…';
        return '先填写任务提案并生成主KV…';
      }
      if (isPosterPlanBWorkspace) {
        if (state.active === 'poster-plan-b') return '补充新海报信息，或点击「生成海报」…';
        if (previewedImageAssetKey === 'kv') return '针对当前主KV说明要改什么，或输入「填写海报信息」…';
        if (previewedImageAssetKey === 'poster') return '针对当前海报说明要改什么…';
        return '先填写主KV需求并生成主KV…';
      }
      if (isPosterPlanCWorkspace) {
        if (state.active === 'brief') return '填写任务提案后选择生成路线…';
        if (state.active === 'poster-plan-c') return '在列表中新增海报/图片，或打开已有产物…';
        if (previewedImageAssetKey === 'kv') return '可修改当前主KV，或进入海报/图片列表…';
        if (previewedImageAssetKey === 'poster') return '针对当前海报/图片说明要改什么…';
        return '先完成任务提案并选择生成路线…';
      }
      if (flowEntry === 'script' || (state.active === 'copy' && Boolean(scriptContent.trim()))) {
        return scriptContent.trim() ? '针对当前话术说明要改什么…' : '输入「生成话术」…';
      }
      switch (state.active) {
        case 'brief': return '补充任务提案要求…';
        case 'storyline': return '说明希望调整的故事线内容…';
        case 'ppt-outline': return '补充页面脚本的修改要求…';
        case 'ppt-design': return pptResult?.slides?.length ? `针对第 ${creatorPptPageIndex + 1} 页说明要改什么…` : '补充 PPT 生成要求…';
        case 'team': return '补充团队反馈或修改要求…';
        case 'submit': return '说明提交包需要核对的内容…';
        default: return '补充本次任务的要求…';
      }
    }
    const ctx = entryContext;
    if (!ctx) return '全局修改：说明要对全部内容做的调整…';
    switch (ctx.intent) {
      case 'insight':
        return '描述你想洞察的主题，如渠道、疾病领域、受众…';
      case 'copy':
        return ctx.source === 'promo'
          ? '描述你想生成的内容，如 PPT、推文、长图或话术…'
          : '描述文案类型、受众与核心信息…';
      case 'visual':
      case 'visual-template':
        if (ctx.source === 'poster-plan-b') {
          return '填写主KV需求并生成主KV，再补充新海报信息…';
        }
        if (ctx.source === 'poster-plan-c') {
          return '填写任务提案并选择生成主KV或直接生成海报/图片…';
        }
        return ctx.source === 'poster'
          ? '填写任务提案，选择主KV和海报比例…'
          : '描述要生成的图片主题、风格与用途…';
      case 'video':
        return entryContext?.source === 'more'
          ? '可输入「生成主视觉参考」「生成分镜脚本」等指令，或使用中间区域按钮…'
          : '描述视频主题、受众与时长偏好…';
      case 'ppt':
      case 'ppt-template':
        return '描述 PPT 受众、场景与核心内容…';
      default:
        return '直接说你想做什么…';
    }
  };

  const formatScopedUserPrompt = useCallback(
    (text: string) => {
      if (entryContext?.source === 'insight') return text;
      if (promptEditScope === 'global') {
        return `【全局】${text}`;
      }
      const pageNo =
        (workspaceElementSel?.slideIndex ?? creatorPptPageIndex) + 1;
      return `【单页 · 第 ${pageNo} 页】${text}`;
    },
    [entryContext?.source, promptEditScope, workspaceElementSel, creatorPptPageIndex]
  );

  const reset = (
    initialPrompt = '',
    entry?: HomeEntryContext,
    opts?: { homeDraft?: string; attachedMaterials?: LibraryItem[]; silent?: boolean; composerIntake?: boolean }
  ) => {
    const sessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setCurrentSessionId(sessionId);
    if (entry?.source === 'insight') setPosterModel(DEFAULT_MODEL);
    setTitleLocked(false);
    setTaskTitle(DEFAULT_SESSION_TITLE);
    autoTitleSessionRef.current = null;
    setMessages([]);
    setState(emptyWorkspaceState());
    setDemoScriptStep('idle');
    setGuides([]);
    setAttachments([]);
    setSelectedPrompt('');
    setInputValue(opts?.homeDraft ?? initialPrompt);
    setGeneratedImages([]);
    setImageReviewOrigins([]);
    setImageReviewStatuses([]);
    setSelectedImages([]);
    setTopics([]);
    setCopies([]);
    setTeamResult(null);
    setVideoResult(null);
    setVideoVersions([]);
    setSelectedVideoVersionId(null);
    setSelectedVideoIds([]);
    setDraggingVideoId(null);
    setShowVideoScriptEditModal(false);
    setVideoScriptDraft('');
    setVideoScriptEditTargetId(null);
    setPptResult(null);
    setPptOutline(null);
    setPptOutlineGenSnapshot(null);
    setArticleOutline(null);
    setLongImageOutline(null);
    setSelectedLongImageTemplateId(null);
    setPptVersions([]);
    setSelectedPptVersionId(null);
    setModificationTasks((prev) => prev.filter((task) => !isPptDesignModificationTask(task)));
    setCreatorPptPageIndex(0);
    setCreatorRightTab('ai');
    setPromptEditScope('page');
    setWorkspaceElementSel(null);
    setRichTextContent('');
    setScriptContent('');
    setSelectedPptTemplateId(
      entry?.intent === 'ppt-template' && entry.templateTitle
        ? pptTemplateIdFromTitle(entry.templateTitle)
        : null
    );
    setPptWizard(null);
    setVideoWizard(null);
    setVisualWizard(null);
    setInsightSummary('');
    setHotInsightReport(null);
    setRecommendedTopics([]);
    setLiteratureResults([]);
    setAddedLiteratureIds([]);
    setLiteratureRecommendOpen(false);
    setContentBrief(null);
    setStorylineContent('');
    setGenerationLangs(defaultGenerationLangs());
    setPptDeckLang(null);
    setNotesLang(null);
    setMeetingMaterials(emptyMeetingMaterials());
    setPosterPlanB(emptyPosterPlanB());
    setPosterPlanC(emptyPosterPlanC());
    setPosterBrandPickerOpen(false);
    setPosterFavoriteTask(null);
    setPosterBrandGuidelinesOpen(false);
    editingQueueIdRef.current = null;
    setEditingQueueId(null);
    setImageStudio(emptyImageStudio());
    setVideoStudio(emptyVideoStudio());
    setAiVideoFocus(null);
    setAiVideoClips(placeClips(AI_VIDEO_CLIPS));
    setMeetingInfoDraft(null);
    setAddMeetingSessionOpen(false);
    setMeetingReuploadConfirm(null);
    setMeetingTemplateRefreshConfirmOpen(false);
    setSelectedTopics([]);
    setSelectedCopies([]);
    setCopyRevisions([]);
    setCopyRevisionBase('');
    setWorkspacePreviewMaterial(null);
    setSelectedProduct(null);
    setFlowEntry(initialWorkspaceFlowEntry(entry));
    pendingTopicInsightNoteRef.current = '';
    topicInsightUploadPendingRef.current = false;

    if (opts?.silent) {
      const ctx = entry || { intent: 'general' as const };
      setEntryContext(ctx);
      return;
    }

    if (opts?.composerIntake) {
      setEntryContext({ intent: 'general' });
      setFlowEntry(null);
      if (opts.attachedMaterials?.length) {
        setAttachments(opts.attachedMaterials.map(materialAttachmentPill));
      }
      if (opts.homeDraft) addMsg('user', opts.homeDraft, selectedModel);
      addMsg('ai', COMPOSER_INTAKE_HINT, 'DeepSeek-V3.1');
      return;
    }

    if (opts?.homeDraft) {
      const detected = detectHomeIntent(opts.homeDraft);
      const guidance = getHomeInputGuidance(opts.homeDraft, detected);
      const suggestedIntent = guidance.suggestedIntent as HomeEntryIntent;
      const ctx: HomeEntryContext = {
        intent: suggestedIntent,
        templateTitle: entry?.templateTitle,
        source: entry?.source,
      };
      setEntryContext(ctx);
      if (opts.attachedMaterials?.length) {
        setAttachments(opts.attachedMaterials.map(materialAttachmentPill));
      }
      addMsg('user', opts.homeDraft, selectedModel);
      addMsg('ai', guidance.html, 'DeepSeek-V3.1', guidance.chips);
    } else if (opts?.attachedMaterials?.length) {
      const ctx = entry || { intent: 'general' as const };
      setEntryContext(ctx);
      setAttachments(opts.attachedMaterials.map(materialAttachmentPill));
      const titles = opts.attachedMaterials.map((m) => m.title).join('、');
      const welcome = getEntryWelcome(ctx);
      addMsg(
        'ai',
        `已创建新对话，并带入 ${opts.attachedMaterials.length} 项素材：${titles}。默认素材仍会参与生成。<br>${welcome.html}`,
        'DeepSeek-V3.1',
        welcome.chips
      );
    } else {
      const ctx = entry || { intent: 'general' as const };
      setEntryContext(ctx);
      const welcome = getEntryWelcome(ctx);
      addMsg('ai', welcome.html, 'DeepSeek-V3.1', welcome.chips);
    }

  };

  const addMsg = (role: 'user' | 'ai', html: string, model = '用户', quick: string[] = []) => {
    const actionLabel = (value: string) => value.replace(/PPT\s*大纲/g, '页面脚本').replace(/查看大纲/g, '查看页面脚本');
    const isPromoPpt = entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT';
    setMessages(prev => [...prev, { role, html: isPromoPpt && (role === 'ai' || html === '生成PPT大纲') ? actionLabel(html) : html,
      model: role === 'ai' && entryContext?.source !== 'insight' ? selectedModel : model, quick: isPromoPpt ? quick.map(actionLabel) : quick }]);
  };

  const openMockImageInPreview = (
    imageUrl: string,
    title: string,
    assetKey?: VisualAssetKey
  ) => {
    const now = Date.now();
    const isRaster = /\.png|\.jpe?g|\.webp|image\/png|image\/jpeg/i.test(imageUrl);
    setWorkspacePreviewMaterial({
      id: now,
      cat: '生成图片',
      title,
      meta: '本地 Mock 数据',
      cms: false,
      def: false,
      addedAt: now,
      fileName: `${title}${isRaster ? '.png' : '.svg'}`,
      contentType: 'image',
      contentUrl: imageUrl,
      mimeType: isRaster ? 'image/png' : 'image/svg+xml',
    });
    setGeneratedImages((prev) => (prev.includes(imageUrl) ? prev : [...prev, imageUrl]));
    setGeneratedImageMeta((prev) =>
      prev.some((item) => item.copyTitle === title)
        ? prev
        : [...prev, { copyTitle: title, copyIndex: -1, imageIndex: prev.length }]
    );
    setSelectedImages((prev) => [...prev, true].slice(0, Math.max(prev.length + 1, 1)));
    setPreviewedImageAssetKey(assetKey || null);
    setImagePageVersionEpoch((value) => value + 1);
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('visual') ? prev.tabs : [...prev.tabs, 'visual'],
      active: 'visual',
      visual: true,
    }));
  };

  const publishChatImage = (opts: {
    html: string;
    imageUrl: string;
    imageTitle: string;
    assetKey: VisualAssetKey;
    actionLabel?: string;
    quick?: string[];
  }) => {
    setMessages((prev) => [
      ...prev,
      {
        role: 'ai',
        html: opts.html,
        model: '本地 Mock',
        imageUrl: opts.imageUrl,
        imageTitle: opts.imageTitle,
        imageActionLabel: opts.actionLabel || (opts.assetKey === 'kv' ? '修改主KV' : opts.assetKey === 'mobile' ? '修改手机版' : '修改海报'),
        imageAssetKey: opts.assetKey,
        quick: opts.quick,
      },
    ]);
  };

  const latestVisualAsset = (assetKey: VisualAssetKey) => {
    const fromTasks = [...modificationTasks]
      .filter((task) => task.assetKey === assetKey && task.imageSnapshot)
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (fromTasks?.imageSnapshot) {
      return { url: fromTasks.imageSnapshot, title: fromTasks.targetLabel || assetKey };
    }
    if (assetKey === 'kv') return { url: MOCK_KV_VERSIONS.current.dataUrl, title: MOCK_KV_VERSIONS.current.title };
    if (assetKey === 'mobile') return { url: MOCK_MOBILE_VERSIONS.current.dataUrl, title: MOCK_MOBILE_VERSIONS.current.title };
    return { url: MOCK_POSTER_VERSIONS.current.dataUrl, title: MOCK_POSTER_VERSIONS.current.title };
  };

  const hasVisualAsset = (assetKey: VisualAssetKey) =>
    modificationTasks.some((task) => task.assetKey === assetKey) ||
    messages.some((msg) => msg.imageAssetKey === assetKey);

  const seedVisualTasks = (assetKey: VisualAssetKey) => {
    const seeded = createMockVisualTasks(assetKey);
    setModificationTasks((prev) => [
      ...prev.filter((task) => task.assetKey !== assetKey),
      ...seeded,
    ]);
  };

  const openMeetingTemplates = (tab: 'poster' | 'ppt' = 'poster') => {
    setWorkspacePreviewMaterial(null);
    setMeetingMaterials((prev) => ({ ...prev, templateTab: tab, showAllSessions: false }));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('meeting-templates') ? prev.tabs : [...prev.tabs, 'meeting-templates'],
      active: 'meeting-templates',
      meetingTemplates: true,
    }));
  };

  const openMeetingProduct = (sessionId: string, kind: 'poster' | 'ppt') => {
    const session = meetingMaterials.sessions.find((item) => item.id === sessionId);
    if (!session?.infoParsed) {
      toast('尚未上传会议信息');
      if (session) openMeetingInfoForm(sessionId);
      else beginMeetingInfoForm();
      return;
    }
    setWorkspacePreviewMaterial(null);
    setMeetingMaterials((prev) => ({
      ...prev,
      currentSessionId: sessionId,
      showAllSessions: false,
      sessionTab: kind,
      outputKind: kind,
      infoFormOpen: false,
    }));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('meeting-sessions') ? prev.tabs : [...prev.tabs, 'meeting-sessions'],
      active: 'meeting-sessions',
      meetingSessions: true,
    }));
  };

  const revealMeetingSessionTab = () => {
    setWorkspacePreviewMaterial(null);
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('meeting-sessions') ? prev.tabs : [...prev.tabs, 'meeting-sessions'],
      active: 'meeting-sessions',
      meetingSessions: true,
    }));
  };

  const openMeetingUploadPage = (sessionId?: string, create = false) => {
    if (!meetingMaterials.mainKvUrl) {
      toast('请先确认主KV');
      return false;
    }
    if (!meetingMaterials.templatesReady) {
      toast('请先生成会议模板');
      return false;
    }
    const named = sessionId
      ? meetingMaterials.sessions.find((item) => item.id === sessionId)
      : null;
    const current = named || (!create ? currentMeetingSession(meetingMaterials) : null);
    const blank = meetingMaterials.sessions.find(
      (item) => !item.name.trim() && !item.info && !item.posterReady && !item.pptReady
    );
    const target = current || (create ? blank : blank);
    const id = target?.id ?? `ms_${Date.now()}`;
    setMeetingInfoDraft(null);
    setMeetingMaterials((prev) => ({
      ...prev,
      sessions: target
        ? prev.sessions.map((item) =>
            item.id === id ? { ...item, posterRatio: item.posterRatio || '智能' } : item
          )
        : [
            ...prev.sessions,
            { id, name: '', posterReady: false, pptReady: false, posterRatio: '智能' },
          ],
      currentSessionId: id,
      sessionTab: 'info',
      showAllSessions: false,
      infoFormOpen: false,
    }));
    revealMeetingSessionTab();
    return true;
  };

  const beginMeetingInfoForm = () => openMeetingUploadPage(undefined, true);

  const openMeetingInfoForm = (sessionId?: string) => openMeetingUploadPage(sessionId, false);

  const openMeetingSessions = (opts?: { showAll?: boolean; tab?: 'info' | 'poster' | 'ppt' }) => {
    setWorkspacePreviewMaterial(null);
    setMeetingMaterials((prev) => ({
      ...prev,
      showAllSessions: Boolean(opts?.showAll),
      sessionTab: opts?.tab || prev.sessionTab,
      outputKind: opts?.tab === 'poster' || opts?.tab === 'ppt' ? opts.tab : prev.outputKind,
      infoFormOpen: false,
    }));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('meeting-sessions') ? prev.tabs : [...prev.tabs, 'meeting-sessions'],
      active: 'meeting-sessions',
      meetingSessions: true,
    }));
  };

  const generateMeetingKv = () => {
    const urls = [
      '/demo-assets/poster-studio/kv.png',
      '/demo-assets/poster-studio/countdown-3.png',
      '/demo-assets/poster-studio/countdown-2.png',
      '/demo-assets/poster-studio/countdown-1.png',
    ];
    const candidates = urls.slice(0, 4).map((url, index) => ({
      id: `meeting_kv_${Date.now()}_${index}`,
      title: `会议主KV方案 ${index + 1}`,
      url,
    }));
    const first = candidates[0];
    if (!first) return;
    setMeetingMaterials((prev) => ({
      ...prev,
      kvBrief: {
        ...prev.kvBrief,
        requirement: prev.kvBrief.requirement.trim() || '系列会议主视觉',
      },
      kvCandidates: candidates,
      activeKvCandidateId: first.id,
      selectedKvId: null,
      mainKvUrl: undefined,
      uploadedKvFileName: undefined,
      templatesReady: false,
    }));
    seedVisualTasks('kv');
    openMockImageInPreview(first.url, first.title, 'kv');
    addMsg(
      'ai',
      `已根据任务提案生成 ${candidates.length} 个会议主KV方案。请切换预览并选择一个作为主KV。`,
      '本地 Mock'
    );
  };

  const useUploadedMeetingKv = (fileName: string, dataUrl: string) => {
    const candidate = {
      id: `meeting_kv_upload_${Date.now()}`,
      title: fileName.replace(/\.[^.]+$/, '') || '上传主KV',
      url: dataUrl,
    };
    setMeetingMaterials((prev) => ({
      ...prev,
      kvCandidates: [candidate],
      activeKvCandidateId: candidate.id,
      selectedKvId: candidate.id,
      mainKvUrl: dataUrl,
      uploadedKvFileName: fileName,
      templatesReady: false,
    }));
    seedVisualTasks('kv');
    openMockImageInPreview(dataUrl, candidate.title, 'kv');
    addMsg('ai', `已将「${fileName}」设为本次系列会议的主KV。`, '本地 Mock');
  };

  const activateMeetingKv = (candidateId: string) => {
    const candidate = meetingMaterials.kvCandidates.find((item) => item.id === candidateId);
    if (!candidate) return;
    setMeetingMaterials((prev) => ({ ...prev, activeKvCandidateId: candidateId }));
    openMockImageInPreview(candidate.url, candidate.title, 'kv');
  };

  const confirmMeetingKv = (candidateId: string) => {
    const candidate = meetingMaterials.kvCandidates.find((item) => item.id === candidateId);
    if (!candidate) return;
    setMeetingMaterials((prev) => ({
      ...prev,
      activeKvCandidateId: candidateId,
      selectedKvId: candidateId,
      mainKvUrl: candidate.url,
    }));
    openMockImageInPreview(candidate.url, candidate.title, 'kv');
    toast(`已将「${candidate.title}」设置为主KV`);
  };

  const openMeetingTemplateBrief = () => {
    if (!meetingMaterials.mainKvUrl) {
      toast('请先选择并设置主KV');
      return;
    }
    setMeetingMaterials((prev) => ({ ...prev, templatesReady: true, templateTab: 'poster' }));
    openMeetingTemplates('poster');
  };

  const confirmMeetingKvAndOpenTemplateBrief = (candidateId: string) => {
    const candidate = meetingMaterials.kvCandidates.find((item) => item.id === candidateId);
    if (!candidate) return;
    setMeetingMaterials((prev) => ({
      ...prev,
      activeKvCandidateId: candidateId,
      selectedKvId: candidateId,
      mainKvUrl: candidate.url,
      templatesReady: true,
      templateTab: 'poster',
    }));
    openMeetingTemplates('poster');
    toast(`已将「${candidate.title}」设置为主KV`);
  };

  const generatePosterPlanBKv = () => {
    if (!posterPlanB.kvBrief.requirement.trim()) {
      toast('请先填写主KV需求');
      return;
    }
    const urls = POSTER_PLAN_B_KV_MOCKS;
    const candidates = urls.slice(0, 4).map((url, index) => ({
      id: `kv_b_${Date.now()}_${index}`,
      title: `主KV方案 ${index + 1}`,
      url,
    }));
    const first = candidates[0];
    if (!first) return;
    setPosterPlanB((prev) => ({
      ...prev,
      kvCandidates: candidates,
      activeKvCandidateId: first.id,
      selectedKvId: null,
      mainKvUrl: undefined,
      uploadedKvFileName: undefined,
    }));
    openMockImageInPreview(first.url, first.title, 'kv');
    addMsg(
      'ai',
      `已根据任务提案生成 ${candidates.length} 个主KV方案。请切换预览并选择一个作为主KV。`,
      '本地 Mock'
    );
  };

  const useUploadedPosterPlanBKv = (fileName: string, dataUrl: string) => {
    const candidate = {
      id: `kv_b_upload_${Date.now()}`,
      title: fileName.replace(/\.[^.]+$/, '') || '上传主KV',
      url: dataUrl,
    };
    setPosterPlanB((prev) => ({
      ...prev,
      kvCandidates: [candidate],
      activeKvCandidateId: candidate.id,
      selectedKvId: candidate.id,
      mainKvUrl: dataUrl,
      uploadedKvFileName: fileName,
    }));
    openMockImageInPreview(dataUrl, candidate.title, 'kv');
    addMsg('ai', `已将「${fileName}」设为本次任务主KV。`, '本地 Mock');
  };

  const activatePosterPlanBKv = (candidateId: string) => {
    const candidate = posterPlanB.kvCandidates.find((item) => item.id === candidateId);
    if (!candidate) return;
    setPosterPlanB((prev) => ({ ...prev, activeKvCandidateId: candidateId }));
    openMockImageInPreview(candidate.url, candidate.title, 'kv');
  };

  const confirmPosterPlanBKv = (candidateId: string) => {
    const candidate = posterPlanB.kvCandidates.find((item) => item.id === candidateId);
    if (!candidate) return;
    setPosterPlanB((prev) => ({
      ...prev,
      activeKvCandidateId: candidateId,
      selectedKvId: candidateId,
      mainKvUrl: candidate.url,
    }));
    openMockImageInPreview(candidate.url, candidate.title, 'kv');
    toast(`已将「${candidate.title}」设置为主KV`);
  };

  const confirmPosterPlanBKvAndOpenList = (candidateId: string) => {
    confirmPosterPlanBKv(candidateId);
  };

  const openPosterPlanBForm = (requestId: string) => {
    const request = posterPlanB.requests.find((item) => item.id === requestId);
    if (!request) return;
    setWorkspacePreviewMaterial(null);
    setPosterPlanB((prev) => ({
      ...prev,
      currentRequestId: requestId,
      view: 'new',
      draftText: request.draftText || '',
      uploadFileName: request.uploadFileName,
      posterTitle: request.posterTitle || '',
      posterCoreContent: request.posterCoreContent || '',
      posterAudience: request.posterAudience || '',
      posterTitleFont: request.posterTitleFont || prev.posterTitleFont,
      posterCoreFont: request.posterCoreFont || prev.posterCoreFont,
      posterRatio: request.posterRatio || '3:4',
      useCanva: Boolean(request.useCanva),
    }));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('poster-plan-b')
        ? prev.tabs
        : [...prev.tabs, 'poster-plan-b'],
      active: 'poster-plan-b',
      posterPlanB: true,
    }));
  };

  const openPosterPlanBBrief = () => {
    const current = posterPlanB.requests.find((item) => item.id === posterPlanB.currentRequestId);
    if (!current) {
      toast('请先在左侧新增海报');
      return;
    }
    openPosterPlanBForm(current.id);
  };

  const startNewPosterPlanB = () => {
    if (!posterPlanB.mainKvUrl) {
      toast('请先确认主KV');
      return;
    }
    const draft = newPosterPlanBDraft();
    setWorkspacePreviewMaterial(null);
    setContextPanelOpen(true);
    setPosterPlanB((prev) => ({
      ...prev,
      requests: [...prev.requests, draft],
      currentRequestId: draft.id,
      view: 'new',
      draftText: '',
      uploadFileName: undefined,
      posterTitle: '',
      posterCoreContent: '',
      posterAudience: '',
      posterTitleFont: draft.posterTitleFont || prev.posterTitleFont,
      posterCoreFont: draft.posterCoreFont || prev.posterCoreFont,
      posterRatio: draft.posterRatio || '3:4',
      useCanva: false,
    }));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('poster-plan-b')
        ? prev.tabs
        : [...prev.tabs, 'poster-plan-b'],
      active: 'poster-plan-b',
      posterPlanB: true,
    }));
  };

  const openPosterPlanBList = () => {
    if (!posterPlanB.mainKvUrl) {
      toast('请先选择并设置主KV');
      return;
    }
    setWorkspacePreviewMaterial(null);
    setPosterPlanB((prev) => ({ ...prev, view: 'list' }));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('poster-plan-b')
        ? prev.tabs
        : [...prev.tabs, 'poster-plan-b'],
      active: 'poster-plan-b',
      posterPlanB: true,
    }));
  };

  const openPosterPlanBMainKv = () => {
    const asset = latestVisualAsset('kv');
    const imageUrl = posterPlanB.mainKvUrl || asset.url;
    const selectedCandidate = posterPlanB.kvCandidates.find(
      (item) => item.id === posterPlanB.selectedKvId
    );
    openMockImageInPreview(imageUrl, selectedCandidate?.title || asset.title || '主KV', 'kv');
    setPosterPlanB((prev) => ({
      ...prev,
      currentRequestId: null,
      activeKvCandidateId: prev.selectedKvId || prev.activeKvCandidateId,
      mainKvUrl: imageUrl,
    }));
  };

  const openPosterPlanBResult = (requestId: string) => {
    const request = posterPlanB.requests.find((item) => item.id === requestId);
    if (!request?.posterUrl) return;
    setPosterPlanB((prev) => ({ ...prev, currentRequestId: requestId, view: 'list' }));
    openMockImageInPreview(request.posterUrl, request.title, 'poster');
    const nextImages = generatedImages.includes(request.posterUrl)
      ? generatedImages
      : [...generatedImages, request.posterUrl];
    const selectedIndex = nextImages.indexOf(request.posterUrl);
    setSelectedImages(nextImages.map((_, index) => index === selectedIndex));
  };

  const openPosterPlanBItem = (requestId: string) => {
    const request = posterPlanB.requests.find((item) => item.id === requestId);
    if (!request) return;
    const phase = posterPlanBPhase(request);
    if (phase === 'brief' || posterPlanBIsDraft(request)) {
      openPosterPlanBForm(requestId);
      return;
    }
    if (phase === 'team') {
      setPosterPlanB((prev) => ({ ...prev, currentRequestId: requestId }));
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('team') ? prev.tabs : [...prev.tabs, 'team'],
        active: 'team',
        team: true,
      }));
      return;
    }
    if (phase === 'veeva') {
      setPosterPlanB((prev) => ({ ...prev, currentRequestId: requestId }));
      setState((prev) => ({ ...prev, submit: true, active: 'submit' }));
      return;
    }
    openPosterPlanBResult(requestId);
  };

  const generatePosterPlanB = () => {
    if (!selectedProduct) {
      toast('请先选择产品');
      return;
    }
    if (!posterPlanB.mainKvUrl && !hasVisualAsset('kv')) {
      toast('请先生成主KV');
      return;
    }
    const titleFont =
      EDITOR_FONT_FAMILIES.find((item) => item.value === posterPlanB.posterTitleFont)?.label || '微软雅黑';
    const coreFont =
      EDITOR_FONT_FAMILIES.find((item) => item.value === posterPlanB.posterCoreFont)?.label || '微软雅黑';
    const information = [
      `标题：${posterPlanB.posterTitle.trim()}`,
      `标题字体：${titleFont}`,
      `核心内容：${posterPlanB.posterCoreContent.trim()}`,
      `核心内容字体：${coreFont}`,
      `比例：${posterPlanB.posterRatio}`,
    ].join('\n');
    if (!posterPlanB.posterTitle.trim() || !posterPlanB.posterCoreContent.trim()) {
      toast('请完成标题、核心内容和比例');
      return;
    }
    const currentDraft = posterPlanB.requests.find((item) => item.id === posterPlanB.currentRequestId);
    const id = currentDraft?.id || `poster_b_${Date.now()}`;
    const title = posterPlanB.posterTitle.trim();
    const posterUrl = buildPosterPlanBDataUrl(
      selectedProduct.name,
      information,
      posterPlanB.uploadFileName,
      posterPlanB.requests.length + 1
    );
    const request = {
      ...(currentDraft || {}),
      id,
      title,
      information,
      uploadFileName: posterPlanB.uploadFileName,
      posterUrl,
      sourceKvUrl: posterPlanB.mainKvUrl || latestVisualAsset('kv').url,
      useCanva: Boolean(posterPlanB.useCanva),
      phase: 'poster' as const,
      posterTitle: posterPlanB.posterTitle,
      posterCoreContent: posterPlanB.posterCoreContent,
      posterAudience: posterPlanB.posterAudience,
      posterTitleFont: posterPlanB.posterTitleFont,
      posterCoreFont: posterPlanB.posterCoreFont,
      posterRatio: posterPlanB.posterRatio,
      teamReviewStatus: 'idle' as const,
      veevaStatus: 'idle' as const,
      createdAt: currentDraft?.createdAt || Date.now(),
    };
    setPosterPlanB((prev) => ({
      ...prev,
      view: 'list',
      requests: prev.requests.some((item) => item.id === id)
        ? prev.requests.map((item) => (item.id === id ? request : item))
        : [...prev.requests, request],
      currentRequestId: id,
    }));
    openMockImageInPreview(posterUrl, title, 'poster');
    const nextImages = generatedImages.includes(posterUrl)
      ? generatedImages
      : [...generatedImages, posterUrl];
    const selectedIndex = nextImages.indexOf(posterUrl);
    setSelectedImages(nextImages.map((_, index) => index === selectedIndex));
    addMsg(
      'ai',
      request.useCanva
        ? `已基于「${selectedProduct.name}」主KV和当前海报信息，通过 Canva 生成「${title}」。可前往 Canva 继续编辑，或同步编辑结果。`
        : `已基于「${selectedProduct.name}」主KV和当前海报信息生成「${title}」。您可以手动编辑，也可以提交团队意见收集或 Veeva 审批。`,
      '本地 Mock',
      request.useCanva
        ? ['去Canva编辑', '同步Canva编辑结果', '填写新的海报信息']
        : ['填写新的海报信息', '提交到Veeva Vault']
    );
  };

  const openPosterPlanBTeamReview = (requestId: string) => {
    const request = posterPlanB.requests.find((item) => item.id === requestId);
    if (!request?.posterUrl) {
      toast('请先生成海报');
      return;
    }
    openPosterPlanBResult(requestId);
    openTeamReview('visual', requestId);
  };

  const submitPosterPlanBToVeeva = (requestId: string) => {
    const request = posterPlanB.requests.find((item) => item.id === requestId);
    if (!request) return;
    setPosterPlanB((prev) => ({
      ...prev,
      currentRequestId: requestId,
      requests: prev.requests.map((item) =>
        item.id === requestId ? { ...item, veevaStatus: 'prepared', phase: 'veeva' } : item
      ),
    }));
    runSubmit();
  };

  const confirmPosterPlanBVeeva = () => {
    const requestId = posterPlanB.currentRequestId;
    if (!requestId) {
      toast('已提交至 Veeva Vault');
      return;
    }
    setPosterPlanB((prev) => ({
      ...prev,
      requests: prev.requests.map((item) =>
        item.id === requestId ? { ...item, veevaStatus: 'submitted', phase: 'veeva' } : item
      ),
    }));
    toast('当前海报已提交至 Veeva Vault');
  };

  const openPosterPlanCList = () => {
    if (posterPlanC.route === 'pending') {
      toast('请先选择 Plan C 生成路线');
      return;
    }
    if (posterPlanC.route === 'direct') {
      const request =
        posterPlanC.requests.find((item) => item.id === posterPlanC.currentRequestId) ||
        posterPlanC.requests[0];
      if (request) openPosterPlanCResult(request.id);
      return;
    }
    setWorkspacePreviewMaterial(null);
    setPosterPlanC((prev) => ({ ...prev, view: 'list' }));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('poster-plan-c')
        ? prev.tabs
        : [...prev.tabs, 'poster-plan-c'],
      active: 'poster-plan-c',
      posterPlanC: true,
    }));
  };

  const startPosterPlanCKvRoute = () => {
    const asset = latestVisualAsset('kv');
    setFlowEntry('posterPlanCKv');
    setPosterPlanC((prev) => ({
      ...prev,
      route: 'kv',
      mainKvUrl: asset.url,
      currentRequestId: null,
      view: 'list',
    }));
    seedVisualTasks('kv');
    openMockImageInPreview(asset.url, asset.title, 'kv');
    addMsg(
      'ai',
      '已按任务提案生成主KV。确认或修改主KV后，请进入海报/图片列表新增产物。',
      '本地 Mock',
      ['进入海报/图片列表']
    );
  };

  const startPosterPlanCDirectRoute = () => {
    if (!selectedProduct) {
      toast('请先选择产品');
      return;
    }
    const proposal = meetingMaterials.taskProposal ?? emptyMeetingTaskProposal();
    const information =
      [proposal.theme, proposal.style, proposal.mainVisualElements, proposal.other]
        .map((item) => item.trim())
        .filter(Boolean)
        .join('\n') || '根据当前任务提案直接生成海报/图片';
    const title = proposal.theme.trim() || 'Plan C 直接生成图片';
    const id = `poster_c_direct_${Date.now()}`;
    const posterUrl = buildPosterPlanBDataUrl(
      selectedProduct.name,
      information,
      undefined,
      1,
      'direct'
    );
    const request = {
      id,
      title,
      information,
      posterUrl,
      teamReviewStatus: 'idle' as const,
      veevaStatus: 'idle' as const,
      createdAt: Date.now(),
    };
    setFlowEntry('posterPlanCDirect');
    setPosterPlanC({
      route: 'direct',
      draftText: '',
      uploadFileName: undefined,
      mainKvUrl: undefined,
      requests: [request],
      currentRequestId: id,
      view: 'list',
    });
    seedVisualTasks('poster');
    openMockImageInPreview(posterUrl, title, 'poster');
    addMsg(
      'ai',
      '已根据任务提案直接生成一张海报/图片。该路线不需要进入海报列表，可直接编辑、提交意见收集或发起 Veeva 审批。',
      '本地 Mock'
    );
  };

  const startNewPosterPlanC = () => {
    if (posterPlanC.route === 'direct') {
      toast('直接生成路线仅生成一张图片');
      return;
    }
    setWorkspacePreviewMaterial(null);
    setPosterPlanC((prev) => ({
      ...prev,
      draftText: '',
      uploadFileName: undefined,
      currentRequestId: null,
      view: 'new',
    }));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('poster-plan-c')
        ? prev.tabs
        : [...prev.tabs, 'poster-plan-c'],
      active: 'poster-plan-c',
      posterPlanC: true,
    }));
  };

  const openPosterPlanCMainKv = () => {
    if (!posterPlanC.mainKvUrl) return;
    openMockImageInPreview(posterPlanC.mainKvUrl, 'Plan C 主KV', 'kv');
    setPosterPlanC((prev) => ({ ...prev, currentRequestId: null }));
  };

  const openPosterPlanCResult = (requestId: string) => {
    const request = posterPlanC.requests.find((item) => item.id === requestId);
    if (!request) return;
    setPosterPlanC((prev) => ({ ...prev, currentRequestId: requestId, view: 'list' }));
    openMockImageInPreview(request.posterUrl, request.title, 'poster');
    const nextImages = generatedImages.includes(request.posterUrl)
      ? generatedImages
      : [...generatedImages, request.posterUrl];
    const selectedIndex = nextImages.indexOf(request.posterUrl);
    setSelectedImages(nextImages.map((_, index) => index === selectedIndex));
  };

  const generatePosterPlanC = () => {
    if (!selectedProduct) {
      toast('请先选择产品');
      return;
    }
    if (posterPlanC.route === 'pending') {
      toast('请先选择 Plan C 生成路线');
      return;
    }
    const information = posterPlanC.draftText.trim();
    if (!information && !posterPlanC.uploadFileName) {
      toast('请上传文件或填写海报/图片信息');
      return;
    }
    const id = `poster_c_${Date.now()}`;
    const title = posterPlanBTitle(information, posterPlanC.uploadFileName);
    const posterUrl = buildPosterPlanBDataUrl(
      selectedProduct.name,
      information,
      posterPlanC.uploadFileName,
      posterPlanC.requests.length + 1,
      posterPlanC.route === 'kv' ? 'kv' : 'direct'
    );
    const request = {
      id,
      title,
      information,
      uploadFileName: posterPlanC.uploadFileName,
      posterUrl,
      sourceKvUrl: posterPlanC.route === 'kv' ? posterPlanC.mainKvUrl : undefined,
      useCanva: Boolean(posterPlanC.useCanva),
      teamReviewStatus: 'idle' as const,
      veevaStatus: 'idle' as const,
      createdAt: Date.now(),
    };
    setPosterPlanC((prev) => ({
      ...prev,
      draftText: '',
      uploadFileName: undefined,
      useCanva: false,
      view: 'list',
      requests: [...prev.requests, request],
      currentRequestId: id,
    }));
    seedVisualTasks('poster');
    openMockImageInPreview(posterUrl, title, 'poster');
    const nextImages = generatedImages.includes(posterUrl)
      ? generatedImages
      : [...generatedImages, posterUrl];
    const selectedIndex = nextImages.indexOf(posterUrl);
    setSelectedImages(nextImages.map((_, index) => index === selectedIndex));
    addMsg(
      'ai',
      `已通过 Plan C ${posterPlanC.route === 'kv' ? '主KV' : '直接'}路线生成「${title}」。`,
      '本地 Mock',
      ['新增海报/图片', '提交当前版本到Veeva Vault']
    );
  };

  const openPosterPlanCTeamReview = (requestId: string) => {
    const request = posterPlanC.requests.find((item) => item.id === requestId);
    if (!request) return;
    openPosterPlanCResult(requestId);
    openTeamReview('visual', undefined, requestId);
  };

  const submitPosterPlanCToVeeva = (requestId: string) => {
    const request = posterPlanC.requests.find((item) => item.id === requestId);
    if (!request) return;
    setPosterPlanC((prev) => ({
      ...prev,
      currentRequestId: requestId,
      requests: prev.requests.map((item) =>
        item.id === requestId ? { ...item, veevaStatus: 'prepared' } : item
      ),
    }));
    runSubmit();
  };

  const confirmPosterPlanCVeeva = () => {
    const requestId = posterPlanC.currentRequestId;
    if (!requestId) {
      toast('已提交至 Veeva Vault');
      return;
    }
    setPosterPlanC((prev) => ({
      ...prev,
      requests: prev.requests.map((item) =>
        item.id === requestId ? { ...item, veevaStatus: 'submitted' } : item
      ),
    }));
    toast('当前海报/图片已提交至 Veeva Vault');
  };

  const enqueuePosterJob = (key: string, job: () => Promise<void>) => {
    const prev = posterJobsRef.current.get(key) ?? Promise.resolve();
    const next = prev.then(job, job).finally(() => {
      if (posterJobsRef.current.get(key) === next) posterJobsRef.current.delete(key);
    });
    posterJobsRef.current.set(key, next);
    return next;
  };

  const patchImageStudio = useCallback((updater: (prev: ImageStudioState) => ImageStudioState) => {
    const next = updater(imageStudioRef.current);
    if (next===imageStudioRef.current) return;
    imageStudioRef.current = next;
    setImageStudio(next);
  }, []);

  const posterTaskId = entryContext?.source === 'insight' ? currentSessionId : null;
  const posterUploads = useMemo(() => createPosterUploads(posterTaskId ?? '', input => {
    if (!posterTaskId || posterSession.current !== posterTaskId) return;
    patchImageStudio(prev => ({
      ...prev,
      uploadFileName: input.name,
      inputs: [...prev.inputs, input],
      roundInputIds: [...prev.roundInputIds, input.id],
    }));
  }, error => {
    if (posterSession.current === posterTaskId) requirePosterAccess(error);
  }), [posterTaskId, patchImageStudio]);
  useEffect(() => () => posterUploads.clear(), [posterUploads]);
  const pendingPosterFiles = useSyncExternalStore(posterUploads.subscribe, posterUploads.snapshot);


  const publishPosterChatImages = (products: ImageStudioProduct[], html: string) => {
    setMessages((prev) => [
      ...prev,
      ...products.map((product) => ({
        role: 'ai' as const,
        html,
        model: product.liveRequest?.model ?? LEGACY_MODEL,
        imageUrl: product.imageUrl,
        imageTitle: product.title,
        imageActionLabel: '查看',
        imageAssetKey: 'poster',
        imageProductId: product.id,
        quick: product.useCanva ? ['去Canva编辑', '同步Canva编辑结果'] : [],
      })),
    ]);
    setGeneratedImages((prev) => {
      const next = [...prev];
      for (const product of products) {
        if (!next.includes(product.imageUrl)) next.push(product.imageUrl);
      }
      return next;
    });
  };

  const settlePosterProducts = (productIds: string[], fail: boolean) => {
    patchImageStudio((prev) => ({
      ...prev,
      products: prev.products.map((item) =>
        productIds.includes(item.id)
          ? { ...item, status: fail ? 'failed' : 'ready' }
          : item
      ),
    }));
  };

  // Manual editor commits are synchronous user actions; keep that pre-existing tab behavior.
  const retargetPosterImageTab = (fromId: string, toId: string) => {
    patchImageStudio((prev) => ({
      ...prev,
      openTabIds: prev.openTabIds.includes(fromId) ? Array.from(new Set(prev.openTabIds.map((id) => id === fromId ? toId : id))) : prev.openTabIds,
      activeTab: prev.activeTab === fromId ? toId : prev.activeTab,
      currentProductId: prev.currentProductId === fromId ? toId : prev.currentProductId,
      selectedIds: prev.selectedIds.map((id) => id === fromId ? toId : id),
    }));
  };

  const samePosterSelection = (left: string[], right: string[]) =>
    left.length === right.length && left.every((id, index) => id === right[index]);

  const capturePosterSnapshot = (text: string): ImageStudioTurnSnapshot => {
    const studio = imageStudioRef.current;
    return {
      text,
      posterModel,
      selectedIds: [...studio.selectedIds],
      activeTab: studio.activeTab,
      roundInputIds: [...studio.roundInputIds],
      roundInputs: studio.roundInputIds.flatMap(id=>{
        const input=studio.inputs.find(a=>a.id===id);
        return input ? [{...input}] : [];
      }),
      useCanva: POSTER_SHOW_CANVA_AND_EDITABLE_ENTRIES ? studio.useCanva : false,
      useBrandColors: studio.useBrandColors,
      brandPalette: studio.useBrandColors ? posterPalette : undefined,
      brandElements: studio.inputs.filter((input) => input.kind === 'brand-element' && studio.roundInputIds.includes(input.id)),
      editableOutput: POSTER_SHOW_CANVA_AND_EDITABLE_ENTRIES ? studio.editableOutput : false,
      taskId:currentSessionId ?? undefined,
      skillName: studio.skillName,
      implicit: !studio.brushProductId && (studio.autoSelected || (!studio.selectedIds.length && posterQueueRunningRef.current)),
      skill: studio.skillId===BUILTIN_POSTER_SKILL.id
        ? '海报生成：按用户主题建立主视觉层次，依次组织标题、核心信息和细节，按指定张数和尺寸创作，不添加无依据的文案。'
        : studio.skillId ? loadPersonalSkills().find(s=>s.id===studio.skillId)?.body : undefined,
      brand: studio.useBrandColors && posterBrand ? JSON.stringify({
        product:posterBrand.product.name,palette:posterBrand.palette,typography:posterBrand.typography,
        style:posterBrand.visualStyle?.map(s=>[s.title,s.description]),rules:posterBrand.rules,
      }) : undefined,
      brushProductId: studio.brushProductId,
      brushBounds: studio.brushBounds,
    };
  };

  const guardPosterManualEdit = (productIds: string[], proceed: () => void) => {
    const editingId = editorTarget?.kind === 'image-studio' ? editorTarget.productId : null;
    if (drawerOpen && posterEditorDirtyRef.current && editingId && productIds.includes(editingId)) {
      posterUnsavedActionRef.current = proceed;
      setPosterUnsavedOpen(true);
      return false;
    }
    return true;
  };

  const runPosterGenerationJob = async (
    draft: ImageStudioProduct, snapshot: ImageStudioTurnSnapshot, reply: string, report: ReportPosterActivity
  ) => {
    let ok = false;
    const sessionId = currentSessionId;
    // Queued work keeps the model chosen at send-time. Old stored requests used Turbo.
    const model = draft.liveRequest ? draft.liveRequest.model ?? LEGACY_MODEL : snapshot.posterModel ?? DEFAULT_MODEL;
    const choice = posterChoice(model);
    await enqueuePosterJob('poster-serial', async () => {
      const active = posterSession.current === sessionId;
      const studio = active ? imageStudioRef.current : sessionId ? getSession(sessionId)?.workspace.imageStudio : null;
      if (!studio?.products.some(entry=>entry.id===draft.id)) return;
      const controller = new AbortController();

      let result = draft;
      let html = safeChat(reply);
      let step: PosterActivityStep = {
        id: draft.id + ':prepare',
        label: posterActivityText('准备出图参数', 'Prepare image parameters'),
        status: 'running',
      };
      report(step);
      try {
        const request = draft.liveRequest
          ? { ...draft.liveRequest, model }
          : await makePosterRequest(draft, snapshot, studio.products);
        result = {...draft,liveRequest:request};
        if (posterSession.current === sessionId) patchImageStudio(prev=>({...prev,products:prev.products.map(p=>p.id===draft.id?{...p,liveRequest:request}:p)}));
        const references = posterActivityText(`参考图 ${request.images.length} 张`, `${request.images.length} reference images`);
        report({ ...step, status: 'done', detail: `${request.width} × ${request.height} px · ${references}` });
        const modelName = posterActivityText('千问图像 ', 'Qwen Image ') + choice.name;
        const batch = draft.batch && posterActivityText(
          `第 ${draft.batch.index}/${draft.batch.total} 张`, `Image ${draft.batch.index}/${draft.batch.total}`
        );
        step = {
          id: draft.id + ':generate',
          label: posterActivityText('调用千问图像', 'Call Qwen Image'),
          detail: batch ? `${modelName} · ${batch}` : modelName,
          status: 'running',
        };
        report(step);
        const tool = draft.originKind==='edit' ? edit_image : generate_image;
        result = await tool(result, request, controller.signal, () => {
          report({ ...step, status: 'done' });
          step = {
            id: draft.id + ':load',
            label: posterActivityText('载入生成图片', 'Load generated image'),
            status: 'running',
          };
          report(step);
        }, snapshot.taskId);
        report({ ...step, status: 'done', detail: `${result.naturalWidth} × ${result.naturalHeight} px` });
        html += ' ' + result.naturalWidth + ' × ' + result.naturalHeight + ' px · ' + choice.tier + ' · 千问图像 ' + choice.name;
        if (result.brandWarning) html += '。品牌元素未能合成，请核对后使用。';
        ok = true;
      } catch (error) {
        const status = (error as {status?:number}).status;
        report({ ...step, status: status === 504 || error instanceof PosterOfflineError ? 'interrupted' : 'failed' });
        result = {...result,status:'failed',imageUrl:'',failure:error instanceof Error?error.message:'图像生成失败'};
        const prefix = draft.batch ? `第 ${draft.batch.index}/${draft.batch.total} 张生成失败。` : '';
        html = prefix + safeChat(error instanceof Error ? error.message : '图像生成失败。') + ' 可在画布上手动重试。';
        if (error instanceof PosterOfflineError) {
          html = safeChat(error.message) + ' 请先核对生成记录，再决定是否重试。';
          disconnectPoster();
        } else if (status===402) {
          setPosterDialog('billing');
        } else if (!requirePosterAccess(error) && (status === 401 || status === 503)) {
          void readPosterConfig().then(setPosterConfig).catch(()=>{});
          setPosterDialog('connect');
        }
      }
      const update = (prev: ImageStudioState):ImageStudioState => ({
        ...prev, products: prev.products.map(p=>p.id===result.id
          ? {...p,failure:ok?undefined:result.failure,imageUrl:result.imageUrl,svgMarkup:undefined,status:result.status,liveRequest:result.liveRequest,
              naturalWidth:result.naturalWidth,naturalHeight:result.naturalHeight,brandWarning:result.brandWarning}
          : p),
      });
      // A slow image may finish while the user is in another task.
      if (posterSession.current !== sessionId) {
        const saved = sessionId && getSession(sessionId);
        if (saved && saved.workspace.imageStudio?.products.some(p=>p.id===draft.id)) {
          const savedStudio = update(saved.workspace.imageStudio);
          const batch = savedStudio.products.filter(p=>p.id===result.id ||
            (result.creation && p.creation?.messageId===result.creation.messageId));
          const outcome = resultRecord(batch);
          saved.workspace.imageStudio = {...savedStudio,lastOutput:outcome.lastOutput,
            conversation:[...(savedStudio.conversation??[]),{role:'assistant',content:'实际执行结果 '+outcome.content}]};
          saved.messages.push({role:'ai',html,model,
            ...(ok ? {imageUrl:result.imageUrl,imageProductId:result.id,imageTitle:result.title} : {})});
          saveSession(saved);
          refreshSessionList();
        }
        return;
      }
      if (!imageStudioRef.current.products.some(entry=>entry.id===draft.id)) return;
      patchImageStudio(update);
      if (ok) publishPosterChatImages([result], html);
      else addMsg('ai', html, model);
    });
    return ok;
  };

  const openPosterStudioTab = (productId: string) => {
    setImageStudio((prev) => ({
      ...prev,
      currentProductId: productId,
      autoSelected:false, selectedIds: [productId],
      openTabIds: prev.openTabIds.includes(productId) ? prev.openTabIds : [...prev.openTabIds, productId],
      activeTab: productId,
    }));
  };

  const closePosterStudioTab = (productId: string) => {
    patchImageStudio((prev) => ({
      ...prev,
      openTabIds: prev.openTabIds.filter((id) => id !== productId),
      activeTab: prev.activeTab === productId ? 'canvas' : prev.activeTab,
    }));
  };

  const locatePosterProduct = (productId: string) => {
    setImageStudio((prev) => {
      const product = prev.products.find((item) => item.id === productId);
      if (!product) return prev;
      if (product.onCanvas === false) {
        return placeDroppedPosterProduct(prev, productId);
      }
      return {
        ...prev,
        activeTab: 'canvas',
        autoSelected:false, selectedIds: [productId],
        currentProductId: productId,
        locateProductId: productId,
      };
    });
  };

  const addPosterProductToCanvas = (productId: string, world?: { x: number; y: number }) => {
    setImageStudio((prev) => placeDroppedPosterProduct(prev, productId, world));
  };

  const retryPosterProduct = (productId: string) => {
    const product = imageStudioRef.current.products.find((item) => item.id === productId);
    if (!product || product.status !== 'failed') return;
    if (product.manualAction === 'cutout') {
      if (product.sourceProductId) void runPosterAction([product.sourceProductId], '抠图', product);
      return;
    }
    if (!canGeneratePoster()) return;
    const snapshot = capturePosterSnapshot(product.generationPrompt || product.prompt);
    if (product.liveRequest) snapshot.posterModel = product.liveRequest.model ?? LEGACY_MODEL;
    snapshot.selectedIds = product.sourceProductId ? [product.sourceProductId] : snapshot.selectedIds;
    snapshot.roundInputs = [];
    snapshot.roundInputIds = [];
    if (!product.liveRequest && product.creation) {
      const inputIds = [product.creation.baseId,...product.creation.referenceIds].filter(Boolean);
      snapshot.referenceUrls = inputIds.flatMap(id=>{
        const image=imageStudioRef.current.products.find(p=>p.id===id);
        const asset=imageStudioRef.current.archive?.find(a=>a.id===id);
        return image?.imageUrl?[image.imageUrl]:asset?.previewUrl?[asset.previewUrl]:[];
      });
    }
    snapshot.brushProductId = product.creation?.baseId ?? null;
    snapshot.brushBounds = product.creation?.region;
    snapshot.useCanva = Boolean(product.useCanva);
    snapshot.useBrandColors = Boolean(product.useBrandColors);
    snapshot.brandPalette = product.brandPalette;
    snapshot.brandElements = product.brandElements;
    snapshot.editableOutput = Boolean(product.editable);
    const item: ImageStudioQueueItem = {
      id: `poster_retry_${Date.now()}`,
      text: (product.generationPrompt || product.prompt).trim() || product.title,
      snapshot,
      retryProductIds: [productId],
    };
    patchImageStudio((prev) => ({ ...prev, queue: [...prev.queue, item], products: prev.products.map((entry) => entry.id === productId ? {...entry, status:'generating'} : entry) }));
    revealPosterProducts([product]);
    void drainPosterQueueRef.current();
    toast('已将重试加入队列末尾');
  };

  const revealPosterProducts = (products: ImageStudioProduct[]) => {
    const first = products[0];
    if (!first || imageStudioRef.current.activeTab !== 'canvas') return;
    patchImageStudio((prev) => ({
      ...prev,
      activeTab: 'canvas',
      locateProductId: first.id,
    }));
  };

  const waitForPosterProductsReady = async (productIds: string[]) => {
    const ids = productIds.filter(Boolean);
    if (!ids.length) return;
    const deadline = Date.now() + POSTER_GENERATION_TIMEOUT_MS + 5_000;
    while (Date.now() < deadline &&
      ids.some((id) => imageStudioRef.current.products.find((product) => product.id === id)?.status === 'generating')
    ) {
      await new Promise((resolve) => window.setTimeout(resolve, 120));
    }
  };

  // The local provider accepts one request at a time. Each result owns its
  // placeholder, chat message and retry request, including after a partial failure.
  const finishPosterGeneration = async (
    created: ImageStudioProduct[], snapshot: ImageStudioTurnSnapshot, reply: string, report: ReportPosterActivity
  ) => {
    const initialSelection = imageStudioRef.current.selectedIds;
    const initialPage = imageStudioRef.current.activeTab;
    for (const draft of created) {
      const message = draft.batch && created.length > 1
        ? `已生成第 ${draft.batch.index}/${draft.batch.total} 张图片，并加入画布。`
        : reply;
      await runPosterGenerationJob(draft, snapshot, message, report);
      if (posterOffline.current) {
        if (posterSession.current === currentSessionId) {
          settlePosterProducts(created.slice(created.indexOf(draft)+1).map(product=>product.id), true);
        }
        break;
      }
    }
    if (posterSession.current !== currentSessionId) return;
    const state = imageStudioRef.current;
    const completed = created.map(d=>state.products.find(p=>p.id===d.id)??d);
    const outcome = resultRecord(completed);
    const [id] = outcome.lastOutput;
    const follow = state.activeTab===initialPage && initialPage===snapshot.activeTab &&
      samePosterSelection(state.selectedIds,initialSelection) &&
      (state.autoSelected || samePosterSelection(initialSelection,snapshot.selectedIds));
    const inTab = state.activeTab!=='canvas';
    const switchTab = inTab && created.length===1;
    patchImageStudio(prev=>({
      ...prev,lastOutput:outcome.lastOutput,
      conversation:[...(prev.conversation??[]),{role:'assistant',content:'实际执行结果 '+outcome.content}],
      ...(id && follow && (!inTab || switchTab) ? {
        selectedIds:[id], currentProductId:id, autoSelected:true,
        activeTab:switchTab?id:'canvas',
        openTabIds:switchTab?Array.from(new Set([...prev.openTabIds,id])):prev.openTabIds,
        locateProductId:switchTab?null:id,
      }:{}),
    }));
    if (inTab && created.length>1 && id) toast('已生成 '+outcome.lastOutput.length+' 张图片，请到画布查看。');
  };

  const queuePosterDrafts = (text: string, snapshot: ImageStudioTurnSnapshot, created: ImageStudioProduct[]) => {
    const item: ImageStudioQueueItem = {
      id: `poster_q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text, snapshot,
      placeholderProductIds: created.length ? created.map((product) => product.id) : undefined,
    };
    for (const draft of created) {
      const source = imageStudioRef.current.products.find(p=>p.id===draft.sourceProductId);
      draft.creation = {
        ...(draft.originKind==='regenerate' ? source?.creation : {baseId:source?.id,brand:snapshot.brand}),
        messageId:item.id,userPrompt:text,referenceIds:draft.originKind==='regenerate' ? source?.creation?.referenceIds??[] : [],
      };
    }
    patchImageStudio((prev) => ({ ...prev, queue: [...prev.queue, item], products: [...prev.products, ...created] }));
    revealPosterProducts(created);
    void drainPosterQueueRef.current();
  };

  const queuePosterTool = (source: ImageStudioProduct, dimensions: {width: number; height: number}, prompt: string, operation?: PosterMockOperation, regenerate = false) => {
    if (!canGeneratePoster()) return;
    const snapshot = capturePosterSnapshot(prompt);
    // A canvas tool acts on this explicit image. Unsent composer attachments remain
    // available for the next conversational turn rather than being consumed by a tool.
    snapshot.selectedIds = [source.id];
    snapshot.brandElements = undefined;
    snapshot.roundInputIds = [];
    snapshot.roundInputs = [];
    snapshot.brushBounds = undefined;
    snapshot.brushProductId = null;
    const created = createPosterProducts({
      text: regenerate ? source.generationPrompt || source.prompt : prompt,
      layout:source.layout, allowText:source.allowText,
      count: 1, existing: imageStudioRef.current.products, useCanva: source.useCanva,
      editable: Boolean(source.editable && !operation), useBrandColors: snapshot.useBrandColors,
      brandElements:regenerate?source.brandElements:undefined,
      brandElementPlacement:regenerate?source.brandElementPlacement:undefined,
      brandPalette: snapshot.brandPalette, sourceProductId: source.id,
      titlePrefix: posterTitleStem(source.title), originKind: regenerate ? 'regenerate' : 'edit',
      nearProductId: source.id, dimensions, mockOperation: operation,
    });
    queuePosterDrafts(prompt, snapshot, created);
  };

  const regeneratePosterProduct = (productId: string) => {
    const source = imageStudioRef.current.products.find((item) => item.id === productId);
    if (!source || source.originKind === 'manual' || source.status !== 'ready') return;
    if (!guardPosterManualEdit([source.id], () => { setDrawerOpen(false); regeneratePosterProduct(productId); })) return;
    queuePosterTool(source, { width: source.naturalWidth || 1024, height: source.naturalHeight || 576 }, `重新生成「${source.title}」`, undefined, true);
  };

  const resizePosterProduct = (productId: string, target: PosterResizeTarget) => {
    const source = imageStudioRef.current.products.find((item) => item.id === productId);
    if (!source || source.status !== 'ready') return;
    if (source.useCanva) { toast('Canva 图片请在 Canva 中修改尺寸'); return; }
    const preset = typeof target === 'string' ? posterSizePreset(target) : null;
    const dimensions = preset ? { width: preset.naturalWidth, height: preset.naturalHeight } : typeof target === 'object' ? target : null;
    if (!dimensions || !Number.isInteger(dimensions.width) || !Number.isInteger(dimensions.height) || dimensions.width < 1 || dimensions.height < 1 || dimensions.width > 4096 || dimensions.height > 4096) return;
    if (source.naturalWidth === dimensions.width && source.naturalHeight === dimensions.height) { toast('当前图片已是该尺寸'); return; }
    if (!guardPosterManualEdit([source.id], () => { setDrawerOpen(false); resizePosterProduct(productId, target); })) return;
    queuePosterTool(source, dimensions, `将「${source.title}」调整为${preset?.label || `${dimensions.width} × ${dimensions.height} px`}，保持画面内容与风格`, { kind:'resize' });
  };

  const expandPosterProduct = (productId: string, expansion: PosterExpansion) => {
    const source = imageStudioRef.current.products.find(item => item.id === productId);
    if (!source || source.status !== 'ready') return;
    if (source.useCanva) { toast('Canva 图片请在 Canva 中扩图'); return; }
    if (!guardPosterManualEdit([source.id], () => { setDrawerOpen(false); expandPosterProduct(productId, expansion); })) return;
    const dimensions = expansionSize(source, expansion.scale);
    queuePosterTool(source, dimensions, `将「${source.title}」扩图至 ${expansion.scale.toFixed(2)} 倍，沿原图边缘自然补全画面。`,
      {kind:'expand', ...expansion});
  };

  const selectedPosters = (ids: string[]) => {
    const byId = new Map(imageStudioRef.current.products.map(p => [p.id, p]));
    return Array.from(new Set(ids)).map(id => byId.get(id))
      .filter((p): p is ImageStudioProduct => p?.status === 'ready' && !!p.imageUrl);
  };

  const favoriteIds = useMemo(() => new Set(library.flatMap(item =>
    item.posterTaskId === posterTaskId && item.posterProductId ? [item.posterProductId] : []
  )), [library, posterTaskId]);

  const togglePosterFavorite = async (id: string) => {
    const [product] = selectedPosters([id]);
    if (!product || !posterTaskId || favoriteWrites.current.has(id)) return;
    favoriteWrites.current.add(id);
    try {
      const saved = library.find(item => item.posterTaskId === posterTaskId && item.posterProductId === id);
      if (saved) {
        await deleteKnowledgeItem(saved.id);
        return;
      }
      const brand = posterFavoriteBrand(selectedProduct, currentBrand);
      const favorite = await addPosterFavorite(product, posterTaskId, brand);
      setLibrary(prev => [favorite, ...prev.filter(item =>
        item.posterProductId !== id || item.posterTaskId !== posterTaskId)]);
      toast('已收藏到个人收藏夹 · ' + brand);
    } catch (error) {
      toast(error instanceof Error && error.name === 'Error' ? error.message : '收藏未成功，请检查浏览器存储空间。');
    } finally {
      favoriteWrites.current.delete(id);
    }
  };

  const savePosterEdits = async (
    edits: { product: ImageStudioProduct; blob: Blob }[]
  ) => {
    const task = posterTaskId;
    if (!task || posterSession.current !== task) throw new Error('请返回原海报任务。');
    const saved = [];
    for (const { product, blob } of edits) {
      if (blob.size > 10 * 1024 * 1024) throw new Error('处理后的图片超过 10 MB，请缩小尺寸后再试。');
      if (posterSession.current !== task) throw new Error('任务已切换。');
      const result = await savePosterFile(blob, task);
      saved.push({ product, result });
    }
    if (posterSession.current !== task) throw new Error('任务已切换。');
    const next = insertPosterEdits(saved, '编辑');
    publishPosterChatImages(next, '已完成编辑，原图已保留。');
    toast('已新增 ' + next.length + ' 张编辑结果，原图已保留。');
  };

  const insertPosterEdits = (
    edits: { product: ImageStudioProduct; result?: Awaited<ReturnType<typeof savePosterFile>> }[],
    action: '抠图' | '编辑'
  ) => {
    const studio = imageStudioRef.current;
    const products = [...studio.products];
    const next: ImageStudioProduct[] = [];
    for (const { product, result } of edits) {
      const source = products.find(p => p.id === product.id);
      if (!source) continue;
      const width = result?.width ?? source.naturalWidth ?? source.displayWidth ?? 180;
      const height = result?.height ?? source.naturalHeight ?? source.displayHeight ?? 180;
      const position = nextPosterPlacementNear(products, width >= height, source,
        source.displayWidth && source.displayHeight ? { width: source.displayWidth, height: source.displayHeight } : undefined);
      const label = action === '抠图' ? '去除背景' : '手动编辑';
      const title = nextPosterTitle(posterTitleStem(source.title) + ' · ' + action, products);
      const derived: ImageStudioProduct = {
        id: 'image_studio_manual_' + crypto.randomUUID(), kind: 'poster', title, ...position,
        naturalWidth: width, naturalHeight: height, imageUrl: result?.imageUrl ?? '',
        createdAt: Date.now(), sourceProductId: source.id, originKind: 'manual',
        status: result ? 'ready' : 'generating', manualAction: action === '抠图' ? 'cutout' : undefined,
        prompt: source.prompt + ' · ' + label, layout: source.layout, allowText: source.allowText,
        onCanvas: true, editable: false,
        creation: { messageId: 'manual_' + crypto.randomUUID(), baseId: source.id,
          userPrompt: label, referenceIds: [source.id], brand: source.creation?.brand },
      };
      products.push(derived);
      next.push(derived);
    }
    if (!next.length) throw new Error('未能找到原图。');
    const ids = next.map(p => p.id);
    const fromEditor = studio.activeTab !== 'canvas' && edits.length === 1 && studio.activeTab === edits[0].product.id;
    const follow = fromEditor || (studio.activeTab === 'canvas' &&
      edits.every(({ product }) => studio.selectedIds.includes(product.id)));
    patchImageStudio(prev => ({
      ...prev, products, lastOutput: ids,
      ...(follow ? {
        autoSelected: true, currentProductId: ids[0], selectedIds: ids,
        activeTab: fromEditor ? ids[0] : 'canvas',
        openTabIds: fromEditor ? [...prev.openTabIds, ids[0]] : prev.openTabIds,
        locateProductId: fromEditor ? null : ids[0],
        brushProductId: null, brushBounds: undefined,
      } : {}),
    }));
    return next;
  };

  const runPosterAction = async (ids: string[], kind: '抠图' | '导出', retry?: ImageStudioProduct) => {
    const targets = selectedPosters(ids);
    if (!targets.length || !posterTaskId || ids.some(id => busyPosterIds.current.has(id))) return;
    ids.forEach(id => busyPosterIds.current.add(id));
    setProcessingIds(new Set(busyPosterIds.current));
    try {
      if (kind === '导出') {
        await exportPosters(targets, posterTaskId);
        toast(targets.length > 1 ? '已打包导出 ' + targets.length + ' 张图片。' : '已导出图片。');
        return;
      }
      // Reserve all slots before decoding any pixels. Keep the same card on retry.
      const drafts = retry ? [retry] : insertPosterEdits(targets.map(product => ({ product })), '抠图');
      if (retry) patchImageStudio(prev => ({
        ...prev, products: prev.products.map(p => p.id === retry.id ? { ...p, status: 'generating', failure: undefined } : p),
      }));
      const failed: string[] = [];
      let completed = 0;
      for (const draft of drafts) {
        if (posterSession.current !== posterTaskId) return;
        try {
          const source = targets.find(p => p.id === draft.sourceProductId)!;
          const blob = await cutoutPoster(source.imageUrl, posterTaskId);
          if (posterSession.current !== posterTaskId) return;
          if (blob.size > 10 * 1024 * 1024) throw new Error('抠图结果超过 10 MB，请缩小尺寸。');
          const result = await savePosterFile(blob, posterTaskId);
          if (posterSession.current !== posterTaskId) return;
          // The user may have moved, resized or renamed the placeholder meanwhile.
          const card = imageStudioRef.current.products.find(p => p.id === draft.id);
          if (card?.status !== 'generating') continue;
          const ready: ImageStudioProduct = {
            ...card, status: 'ready', imageUrl: result.imageUrl, naturalWidth: result.width, naturalHeight: result.height,
          };
          patchImageStudio(prev => ({ ...prev, products: prev.products.map(p => p.id === draft.id ? ready : p) }));
          publishPosterChatImages([ready], '已完成抠图，原图已保留。');
          completed++;
        } catch (error) {
          if (posterSession.current !== posterTaskId) return;
          requirePosterAccess(error);
          settlePosterProducts([draft.id], true);
          failed.push(error instanceof Error ? error.message : '无法识别图片背景。');
        }
      }
      if (failed.length) toast((targets.length > 1 ? '完成 ' + completed + ' 张，失败 ' + failed.length + ' 张。' : '') + failed[0]);
      else if (completed) toast('已新增 ' + completed + ' 张抠图结果，原图已保留。');
    } catch (error) {
      if (posterSession.current === posterTaskId && !requirePosterAccess(error))
        toast(error instanceof Error ? error.message : kind + '失败，请重试。');
    } finally {
      ids.forEach(id => busyPosterIds.current.delete(id));
      setProcessingIds(new Set(busyPosterIds.current));
    }
  };

  const posterWorkspaceActions: PosterWorkspaceActions = {
    task: posterTaskId ?? undefined, brand: selectedProduct, favoriteIds, processingIds,
    onToggleFavorite: id => void togglePosterFavorite(id),
    onCutout: ids => void runPosterAction(ids, '抠图'),
    onExport: ids => void runPosterAction(ids, '导出'),
    onSaveLayers: (product, blob) => savePosterEdits([{ product, blob }]),
    onBatchEdit: ids => {
      const products = selectedPosters(ids);
      if (posterTaskId && products.length) setBatchLayers({ task: posterTaskId, products });
    },
    onBatchRegenerate: ids => {
      if (canGeneratePoster()) ids.forEach(id => regeneratePosterProduct(id));
    },
    onBatchResize: (ids, size) => {
      if (canGeneratePoster()) ids.forEach(id => resizePosterProduct(id, size));
    },
  };

  const executePosterTurn = async (item: ImageStudioQueueItem, report: ReportPosterActivity) => {
    let studio = imageStudioRef.current;
    const text = item.text.trim();
    const snapshot = item.snapshot;
    if (item.placeholderProductIds?.length) {
      let created = studio.products.filter((product) => item.placeholderProductIds?.includes(product.id));
      if (!created.length) return;
      const sourceIds = Array.from(new Set(created.map((product) => product.sourceProductId).filter((id): id is string => Boolean(id))));
      const checkReferences: PosterActivityStep = {
        id: 'references',
        label: posterActivityText('检查参考图', 'Check reference images'),
        status: 'running',
      };
      if (sourceIds.length) report(checkReferences);
      await waitForPosterProductsReady(sourceIds);
      if (posterSession.current !== currentSessionId) return;
      studio = imageStudioRef.current;
      const failedSource = sourceIds.find((id) => studio.products.find((product) => product.id === id)?.status !== 'ready');
      if (failedSource) {
        report({ ...checkReferences, status: 'failed' });
        settlePosterProducts(created.map((product) => product.id), true);
        addMsg('ai', '引用的图片未成功生成或已被删除，请确认原图后重试。', '本地 Mock');
        return;
      }
      if (sourceIds.length && !guardPosterManualEdit(sourceIds, () => undefined)) {
        report({ ...checkReferences, status: 'interrupted' });
        settlePosterProducts(created.map((product) => product.id), true);
        addMsg('ai', '原图尚有未完成的手动编辑，请处理后重试。', '本地 Mock');
        return;
      }
      created = created.map((product) => studio.products.find((entry) => entry.id === product.id) || product);
      const source = sourceIds.length ? studio.products.find((product) => product.id === sourceIds[0]) || null : null;
      if (sourceIds.length) report({ ...checkReferences, status: 'done' });
      const reply = source ? `已生成新图，原图「${source.title}」仍保留在画布中。` : `已生成 ${created.length} 张图片，并加入画布。`;
      await finishPosterGeneration(created, snapshot, reply, report);
      return;
    }
    if (item.retryProductIds?.length) {
      const products = studio.products.filter((product) => item.retryProductIds?.includes(product.id));
      if (!products.length) return;
      patchImageStudio((prev) => ({
        ...prev,
        products: prev.products.map((product) =>
          item.retryProductIds?.includes(product.id) ? { ...product, status: 'generating' } : product
        ),
      }));
      await finishPosterGeneration(products, snapshot, `已重新生成「${products[0].title}」。`, report);
      return;
    }

    // Manual messages go through Qwen before creating any billable image jobs.
    // Canvas tools and explicit retries above already have a definite action.
    const attachments=(snapshot.roundInputs??[]).filter(a=>a.kind!=='brand-element')
      .map(a=>({...a,messageId:item.id,summary:a.summary || text.slice(0,160)}));
    if (attachments.length) patchImageStudio(prev=>({...prev,
      archive:[...(prev.archive??[]).filter(old=>!attachments.some(a=>a.id===old.id)),...attachments]}));
    const history = studio.conversation ?? [];
    const nameFirstTurn = (decision?:PosterDecision) => {
      if (!currentSessionId || posterSession.current!==currentSessionId || titleLocked || history.length) return;
      const productName = selectedProduct?.id === 'other' ? undefined : selectedProduct?.name;
      applyAutoSessionTitle(posterTaskTitle(text, decision, productName), currentSessionId);
    };
    const chatStep: PosterActivityStep = {
      id: 'analysis',
      label: posterActivityText('分析创作需求', 'Analyze creative request'),
      detail: posterConfig?.chatModel,
      status: 'running',
    };
    report(chatStep);
    let job:Awaited<ReturnType<typeof planPoster>>;
    let turn:PosterDecision;
    try {
      if (snapshot.skillName && !snapshot.skill) throw new Error('此 Skill 缺少正文，请重新上传含 SKILL.md 的包或取消选择。');
      job = await planPoster(studio,snapshot,(...args)=>{
        if (posterSession.current!==currentSessionId) throw new Error('任务已切换。');
        return askPosterAssistant(...args);
      });
      turn = job.turn;
    } catch (error) {
      report({ ...chatStep, status: 'failed' });
      if (posterSession.current !== currentSessionId) return;
      const needsAccess = requirePosterAccess(error);
      if (needsAccess || error instanceof PosterOfflineError || (error as {status?:number}).status===502) {
        // Preserve the draft for a manual retry after reconnecting.
        if (!voiceBaseRef.current && !editingQueueIdRef.current && !imageStudioRef.current.roundInputIds.length) {
          setInputValue(value=>value || text);
          voiceBaseRef.current = text;
          const attachments = snapshot.roundInputs ?? [];
          if (attachments.length) patchImageStudio(prev=>({
            ...prev, roundInputIds:snapshot.roundInputIds,
            inputs:[...prev.inputs.filter(input=>!snapshot.roundInputIds.includes(input.id)),...attachments],
          }));
        }
        if (error instanceof PosterOfflineError) disconnectPoster();
      } else {
        nameFirstTurn();
        patchImageStudio(prev=>({...prev,lastOutput:[],conversation:[...history,
          {role:'user',content:text},{role:'assistant',content:'本轮未能执行，没有出图。'}]}));
      }
      const status = (error as {status?:number}).status;
      addMsg('ai', safeChat(error instanceof Error ? error.message : '千问对话失败，本次没有出图。'), '千问');
      if (!needsAccess && (status === 401 || status === 503)) setPosterDialog('connect');
      if (status === 402) setPosterDialog('billing');
      return;
    }
    const outcome = turn.action === 'chat'
      ? posterActivityText('已生成对话回复', 'Reply prepared')
      : posterActivityText('已整理出图要求', 'Image requirements prepared');
    report({ ...chatStep, status: 'done', detail: [chatStep.detail, outcome].filter(Boolean).join(' · ') });
    if (posterSession.current !== currentSessionId) return;
    nameFirstTurn(turn);
    studio = imageStudioRef.current;
    const conversation = [...history, {role:'user' as const, content:text +
      (attachments.length?'\n附件 '+attachments.map(a=>a.name+' '+a.id).join('、'):'')},
      {role:'assistant' as const, content:turn.action === 'chat' ? turn.reply : `本轮出图方案：${turn.prompt}`}];
    patchImageStudio(prev=>({...prev,conversation,memory:turn.memory || prev.memory}));
    if (turn.action === 'chat') {
      addMsg('ai', safeChat(turn.reply), posterConfig?.chatModel || '千问');
      return;
    }

    const referenceUrls = job.refs.map(v=>v.url);
    const {source,base:upload} = job;
    if (source && !guardPosterManualEdit([source.id], () => undefined)) {
      addMsg('ai', '原图尚有未完成的手动编辑，请处理后重试。', '海报');
      return;
    }
    const regenerate = turn.action === 'regenerate' && !!source?.liveRequest;
    const prompt = regenerate ? source!.generationPrompt || source!.prompt : turn.prompt;
    const count = turn.count;
    const directSize = posterSizeIdFromText(text);
    const exact = posterExactDimensions(text) ?? (!directSize ? posterExactDimensions(prompt) : undefined);
    const sizeId = directSize ?? posterSizeIdFromText(prompt);
    const width = source?.naturalWidth ?? upload?.width;
    const height = source?.naturalHeight ?? upload?.height;
    const dimensions = exact ?? (!sizeId && width && height ? {width,height} : undefined);
    const created = createPosterProducts({
      text:prompt, count, existing:studio.products, sourceProductId:source?.id,
      layout:turn.layout, allowText:turn.allowText, titles:turn.titles?.map(cleanImageName),
      titlePrefix:source ? posterTitleStem(source.title) : posterTitle(prompt, turn.layout === 'poster' ? '海报' : '图片'),
      originKind:regenerate ? 'regenerate' : turn.action === 'generate' ? 'generate' : 'edit',
      nearProductId:source?.id, sizeId:dimensions ? undefined : sizeId ?? '3:4', dimensions,
      useBrandColors:snapshot.useBrandColors, brandPalette:snapshot.brandPalette,
      brandElements:regenerate ? source?.brandElements : snapshot.brandElements,
      brandElementPlacement:regenerate ? source?.brandElementPlacement : posterBrandPlacement(text,snapshot.brushProductId===source?.id ? snapshot.brushBounds : undefined),
    });
    for (const draft of created) draft.creation = creationRecord(job,snapshot,item.id);
    patchImageStudio(prev=>({...prev, products:[...prev.products,...created]}));
    if (samePosterSelection(imageStudioRef.current.selectedIds, snapshot.selectedIds)) revealPosterProducts(created);
    await finishPosterGeneration(created, {...snapshot, referenceUrls}, source
      ? `已生成新图，原图「${source.title}」仍保留在画布中。`
      : '已生成 1 张图片，并加入画布。', report);
  };

  const clearQueueEditing = () => { editingQueueIdRef.current = null; setEditingQueueId(null); };

  const discardPosterQueueItem = (id: string) => {
    const item = imageStudioRef.current.queue.find((entry) => entry.id === id);
    if (!item) return;
    const removed = new Set(item.placeholderProductIds || []);
    patchImageStudio((prev) => ({
      ...prev, queue: prev.queue.filter((entry) => entry.id !== id),
      products: prev.products.filter((product) => !removed.has(product.id)).map((product) => item.retryProductIds?.includes(product.id) ? {...product,status:'failed'} : product),
      selectedIds: prev.selectedIds.filter((productId) => !removed.has(productId)),
      currentProductId: prev.currentProductId && removed.has(prev.currentProductId) ? null : prev.currentProductId,
      openTabIds: prev.openTabIds.filter((productId) => !removed.has(productId)),
      activeTab: removed.has(prev.activeTab) ? 'canvas' : prev.activeTab,
    }));
    if (editingQueueIdRef.current === id) { clearQueueEditing(); setInputValue(''); }
    void drainPosterQueueRef.current();
  };

  const trackPosterTurn = (item: ImageStudioQueueItem) => {
    const sessionId = currentSessionId;
    let steps: PosterActivityStep[] = [];
    const userMessage: Message = {
      role: 'user',
      html: safeChat(item.text),
      model: item.snapshot.posterModel ?? DEFAULT_MODEL,
      posterAttachments: messageAttachments(item.snapshot.roundInputs),
      posterActivity: { id: item.id, steps },
    };
    activePosterActivities.current.add(item.id);
    setMessages(previous => [...previous, userMessage]);
    const publish = () => {
      const activity = { id: item.id, steps };
      const update = (previous: Message[]) => {
        const index = previous.findIndex(message => message.posterActivity?.id === item.id);
        if (index < 0) return previous;
        const next = [...previous];
        next[index] = { ...previous[index], posterActivity: activity };
        return next;
      };
      if (posterSession.current === sessionId) {
        setMessages(update);
      } else {
        const saved = sessionId && getSession(sessionId);
        if (!saved) return;
        const messages = update(saved.messages);
        if (messages !== saved.messages) {
          saveSession({ ...saved, messages });
          refreshSessionList();
        }
      }
    };
    return {
      report(step: PosterActivityStep) {
        const index = steps.findIndex(previous => previous.id === step.id);
        steps = index < 0 ? [...steps, step] : steps.map((previous, i) => i === index ? step : previous);
        publish();
      },
      finish() {
        activePosterActivities.current.delete(item.id);
        const interrupted = interruptPosterActivity(steps);
        if (interrupted !== steps) {
          steps = interrupted;
          publish();
        }
      },
    };
  };

  const drainPosterQueue = async () => {
    if (posterQueueRunningRef.current || posterOffline.current) return;
    posterQueueRunningRef.current = true;
    try {
      while (!posterOffline.current && posterSession.current === currentSessionId && imageStudioRef.current.queue.length) {
        const current = imageStudioRef.current.queue[0];
        if (!current || editingQueueIdRef.current === current.id) break;
        patchImageStudio((prev) => ({ ...prev, queue: prev.queue.filter((item) => item.id !== current.id) }));
        const activity = trackPosterTurn(current);
        try { await executePosterTurn(current, activity.report); }
        catch (error) {
          if (posterSession.current === currentSessionId) {
            settlePosterProducts(current.placeholderProductIds || current.retryProductIds || [], true);
            addMsg('ai', '图片处理失败，可在画布中重试。', '本地 Mock');
          }
          console.warn('Poster generation failed', error);
        } finally {
          activity.finish();
        }
      }
    } finally {
      posterQueueRunningRef.current = false;
      if (!posterOffline.current && imageStudioRef.current.queue.length && imageStudioRef.current.queue[0]?.id !== editingQueueIdRef.current) void drainPosterQueueRef.current();
    }
  };
  drainPosterQueueRef.current = drainPosterQueue;

  const enqueuePosterTurn = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const pending = posterUploads.snapshot();
    if (pending.length) {
      toast(pending.some(file => file.status === 'failed')
        ? '有附件上传失败，请重试或移除后再发送。'
        : '附件正在上传，你可以继续添加文件或编辑文字，上传完成后再发送。');
      return;
    }
    if (!canGeneratePoster()) return;
    const studio = imageStudioRef.current;
    const editingId = editingQueueIdRef.current;
    if (editingId) {
      const old = studio.queue.find((item) => item.id === editingId);
      if (old) {
        const removed = new Set(old.placeholderProductIds ?? []);
        const snapshot = { ...old.snapshot, text:trimmed, posterModel };
        patchImageStudio(prev=>({
          ...prev,
          queue:prev.queue.map(item=>item.id===editingId ? {id:editingId,text:trimmed,snapshot} : item),
          products:prev.products.filter(p=>!removed.has(p.id)).map(p=>old.retryProductIds?.includes(p.id) ? {...p,status:'failed'} : p),
          selectedIds:prev.selectedIds.filter(id=>!removed.has(id)),
          openTabIds:prev.openTabIds.filter(id=>!removed.has(id)),
          activeTab:removed.has(prev.activeTab) ? 'canvas' : prev.activeTab,
          currentProductId:prev.currentProductId && removed.has(prev.currentProductId) ? null : prev.currentProductId,
        }));
      }
      clearQueueEditing(); setInputValue(''); void drainPosterQueueRef.current(); return;
    }
    const snapshot = capturePosterSnapshot(trimmed);
    const item: ImageStudioQueueItem = {
      id: `poster_q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: trimmed, snapshot,
    };
    patchImageStudio((prev) => ({
      ...prev, queue: [...prev.queue, item],
      roundInputIds: [],
      inputs: prev.inputs.map(input=>prev.roundInputIds.includes(input.id)?{...input,used:true}:input),
      uploadFileName: undefined, brushProductId: null, brushBounds: undefined,
    }));
    if (snapshot.brushProductId) setBrushClearToken((token) => token + 1);
    setInputValue(''); voiceBaseRef.current = ''; setSelectedPrompt('');
    void drainPosterQueueRef.current();
  };

  const syncPosterCanvaResult = (productId?: string) => {
    const studio = imageStudioRef.current;
    const targetId =
      productId ||
      (studio.activeTab !== 'canvas' ? studio.activeTab : studio.selectedIds[0]) ||
      studio.currentProductId;
    const product = studio.products.find((item) => item.id === targetId);
    if (!product) {
      toast('请先选择需要同步的 Canva 图片');
      return;
    }
    const landscape = (product.naturalWidth || 0) >= (product.naturalHeight || 0);
    const nextAsset =
      POSTER_MOCK_ASSETS.find((asset) => asset.landscape === landscape && asset.kind !== product.kind) ||
      POSTER_MOCK_ASSETS[0];
    patchImageStudio((prev) => ({
      ...prev,
      products: prev.products.map((item) =>
        item.id === product.id
          ? { ...item, imageUrl: nextAsset.imageUrl, kind: nextAsset.kind, svgMarkup: undefined }
          : item
      ),
    }));
    setMessages((prev) =>
      prev.map((msg) => (msg.imageProductId === product.id ? { ...msg, imageUrl: nextAsset.imageUrl } : msg))
    );
    toast('已同步 Canva 编辑结果');
  };

  const selectImageStudioProduct = (productId: string) => {
    openPosterStudioTab(productId);
  };

  const openPosterStudioManualEditor = (productId: string) => {
    const product = imageStudio.products.find((item) => item.id === productId);
    if (!product?.editable) return;
    openVisualEditor(product.imageUrl, { kind: 'image-studio', productId }, imageProductSvg(product));
  };

  const renamePosterProduct = (productId: string, title: string) => {
    const nextTitle = title.trim();
    if (!nextTitle) return;
    setImageStudio((prev) => ({
      ...prev,
      products: prev.products.map((item) => (item.id === productId ? { ...item, title: nextTitle } : item)),
    }));
    setMessages((prev) =>
      prev.map((msg) => (msg.imageProductId === productId ? { ...msg, imageTitle: nextTitle } : msg))
    );
  };

  const closeImageStudioProduct = (productId: string) => {
    if (
      !guardPosterManualEdit([productId], () => {
        setDrawerOpen(false);
        setPosterEditorDirty(false);
        posterEditorDirtyRef.current = false;
        closePosterStudioTab(productId);
      })
    ) {
      return;
    }
    closePosterStudioTab(productId);
  };

  useEffect(() => {
    if (entryContext?.source !== 'insight' || !posterConfig?.configured) return;
    if (!imageStudio.queue.length) return;
    void drainPosterQueueRef.current();
  }, [entryContext?.source, imageStudio.queue.length]);

  const createMeetingSession = (name: string) => {
    const id = `ms_${Date.now()}`;
    const nextName = name.trim();
    setMeetingInfoDraft(null);
    setMeetingMaterials((prev) => ({
      ...prev,
      sessions: [...prev.sessions, { id, name: nextName, posterReady: false, pptReady: false, posterRatio: '智能' }],
      currentSessionId: id,
      sessionTab: 'info',
      showAllSessions: false,
      infoFormOpen: false,
    }));
    setAddMeetingSessionOpen(false);
    revealMeetingSessionTab();
    addMsg(
      'ai',
      `已创建场次「${nextName}」。请下载会议信息模板并上传。`,
      '本地 Mock',
      ['上传会议信息', '查看会议模板']
    );
  };

  const updateCurrentMeetingSession = (patch: Partial<MeetingSession>) => {
    setMeetingMaterials((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) =>
        session.id === prev.currentSessionId ? { ...session, ...patch } : session
      ),
    }));
  };

  const applyMeetingInfoToCurrent = (info: MeetingSessionInfo, source: 'upload' | 'fill') => {
    const session = currentMeetingSession(meetingMaterials);
    const hasExistingOutputs = Boolean(session?.posterReady || session?.pptReady);
    updateCurrentMeetingSession({
      info,
      infoParsed: true,
      ...(source === 'upload' && hasExistingOutputs
        ? {
            posterUpdateReasons: addMeetingUpdateReason(session?.posterUpdateReasons, 'info'),
            pptUpdateReasons: addMeetingUpdateReason(session?.pptUpdateReasons, 'info'),
          }
        : {}),
    });
    setMeetingMaterials((prev) => ({
      ...prev,
      infoFormOpen: false,
      sessionTab: 'info',
      showAllSessions: false,
    }));
    setMeetingInfoDraft(null);
    addMsg(
      'ai',
      source === 'upload'
        ? '会议信息解析成功。请选择海报尺寸后，再生成会议海报或会议串场PPT。'
        : '已保存会议信息。请选择海报尺寸后，再生成会议海报或串场幻灯。',
      '本地 Mock',
      ['生成会议海报', '生成会议串场PPT']
    );
  };

  const regenerateMeetingOutputs = () => {
    if (!meetingReuploadConfirm) return;
    const { sessionId, info } = meetingReuploadConfirm;
    const session = meetingMaterials.sessions.find((item) => item.id === sessionId);
    if (!session) {
      setMeetingReuploadConfirm(null);
      return;
    }
    setMeetingMaterials((prev) => ({
      ...prev,
      currentSessionId: sessionId,
      sessionTab: 'poster',
      outputKind: 'poster',
      showAllSessions: false,
      sessions: prev.sessions.map((item) =>
        item.id === sessionId
          ? {
              ...item,
              info,
              posterReady: true,
              posterUrl: buildSessionPosterDataUrl(item.name, info),
              posterUpdateReasons: [],
              pptReady: true,
              pptSlides: buildSessionPptSlides(item.name, info),
              pptUpdateReasons: [],
            }
          : item
      ),
    }));
    setMeetingReuploadConfirm(null);
    addMsg('ai', '已根据新上传的会议信息重新生成会议海报和串场PPT。', '本地 Mock');
  };

  const regenerateCurrentMeetingArtifact = (kind: 'poster' | 'ppt') => {
    const session = currentMeetingSession(meetingMaterials);
    if (!session?.info) return;
    if (kind === 'poster') {
      updateCurrentMeetingSession({
        posterReady: true,
        posterUrl: buildSessionPosterDataUrl(session.name, session.info),
        posterUpdateReasons: [],
      });
      toast('已基于最新模板和会议信息重新生成会议海报');
      return;
    }
    updateCurrentMeetingSession({
      pptReady: true,
      pptSlides: buildSessionPptSlides(session.name, session.info),
      pptUpdateReasons: [],
    });
    toast('已基于最新模板和会议信息重新生成串场PPT');
  };

  const regenerateAllOutdatedMeetingMaterials = () => {
    setMeetingMaterials((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) => {
        if (!session.info) return session;
        const refreshPoster = Boolean(session.posterUpdateReasons?.length);
        const refreshPpt = Boolean(session.pptUpdateReasons?.length);
        if (!refreshPoster && !refreshPpt) return session;
        return {
          ...session,
          ...(refreshPoster
            ? {
                posterReady: true,
                posterUrl: buildSessionPosterDataUrl(session.name, session.info),
                posterUpdateReasons: [],
              }
            : {}),
          ...(refreshPpt
            ? {
                pptReady: true,
                pptSlides: buildSessionPptSlides(session.name, session.info),
                pptUpdateReasons: [],
              }
            : {}),
        };
      }),
    }));
    setMeetingTemplateRefreshConfirmOpen(false);
    toast('已使用最新模板和各场次最新会议信息更新场次物料');
  };

  const runLiteratureSearch = (query: string, opts?: { reshuffle?: boolean; silent?: boolean }) => {
    const results = searchLiteratureMock(query, { reshuffle: opts?.reshuffle });
    setLiteratureResults(results);
    if (opts?.silent) return;
    const sources = [...new Set(results.map((item) => item.source))].join('、');
    const basedOnAttachments =
      attachments.length > 0
        ? `已结合当前 ${attachments.length} 个附件完成文献检索`
        : '已根据当前页面信息完成文献检索';
    addMsg(
      'ai',
      `${basedOnAttachments}，来源覆盖 <strong>${sources}</strong>，共推荐 <strong>${results.length}</strong> 篇文献。`,
      '文献检索'
    );
  };

  const GENERATED_BRIEF_ID = -4100;

  const syncBriefToLibrary = (brief: ContentBrief, source = entryContext?.source) => {
    const text = formatContentBriefText(
      brief,
      source === 'evidence' || source === 'case' ? 'evidence' : 'default',
      [
        ...(source === 'case' ? (['interpretation'] as const) : []),
        ...(getLang() === 'en' &&
        entryContext?.source === 'promo' &&
        (entryContext?.productFormat || 'PPT') === 'PPT'
          ? (['notes', 'narrative'] as const)
          : []),
      ]
    );
    const item: LibraryItem = {
      id: GENERATED_BRIEF_ID,
      cat: 'Brief',
      title: '任务提案',
      meta: '由洞察或提示词生成',
      cms: false,
      def: false,
      referenced: true,
      addedAt: Date.now(),
      contentType: 'text',
      contentText: text,
    };
    setLibrary((prev) => [item, ...prev.filter((entry) => entry.id !== GENERATED_BRIEF_ID)]);
  };

  const runGenerateBrief = (userNote = '') => {
    const analysis = analyzeBrief(getRecentUserContext(userNote));
    const brief = generateContentBrief({
      userPrompt: userNote || getRecentUserContext(),
      insightText: topicInsightReportText || insightSummary,
      analysis,
      variant:
        entryContext?.source === 'evidence' || entryContext?.source === 'case' ? 'evidence' : 'default',
    });
    if (entryContext?.productFormat) brief.format = entryContext.productFormat;
    setContentBrief(brief);
    syncBriefToLibrary(brief);
    setFlowEntry((prev) => nextLockedFlowEntry(prev, 'brief'));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('brief') ? prev.tabs : [...prev.tabs, 'brief'],
      active: 'brief',
      brief: true,
    }));
    addMsg(
      'ai',
      topicInsightReportText.trim()
        ? '已基于当前话题洞察报告生成任务提案。请点击「任务提案」查看，支持在线编辑与一键复制。'
        : '已根据你的提示词生成任务提案。请点击「任务提案」查看，支持在线编辑与一键复制。',
      '任务提案',
      [
        '查看任务提案',
        entryContext?.productFormat
          ? outlineCommandFromEvidenceFormat(entryContext.productFormat)
          : '生成PPT大纲',
        '检索文献',
      ]
    );
  };

  const startTaskProposal = () => {
    if (
      entryContext?.source === 'poster' ||
      entryContext?.source === 'poster-plan-b' ||
      entryContext?.source === 'poster-plan-c' ||
      flowEntry === 'conferencePoster' ||
      flowEntry === 'posterPlanB' ||
      flowEntry === 'posterPlanCKv' ||
      flowEntry === 'posterPlanCDirect'
    ) {
      setMeetingMaterials((prev) => ({
        ...prev,
        taskProposal: prev.taskProposal ?? emptyMeetingTaskProposal(),
      }));
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('brief') ? prev.tabs : [...prev.tabs, 'brief'],
        active: 'brief',
        brief: true,
      }));
      return;
    }
    setContentBrief((prev) => {
      const base = prev ?? emptyContentBrief();
      return entryContext?.productFormat ? { ...base, format: entryContext.productFormat } : base;
    });
    setFlowEntry((prev) => nextLockedFlowEntry(prev, 'brief'));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('brief') ? prev.tabs : [...prev.tabs, 'brief'],
      active: 'brief',
      brief: true,
    }));
  };

  const applyPromoScenario = (scenarioId: string) => {
    const scenario = PROMO_SCENARIOS.find((item) => item.id === scenarioId);
    if (!scenario) return;
    const brief = promoScenarioBrief(scenario, selectedProduct);
    setContentBrief(brief);
    syncBriefToLibrary(brief);
    setFlowEntry((prev) => nextLockedFlowEntry(prev, 'brief'));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('brief') ? prev.tabs : [...prev.tabs, 'brief'],
      active: 'brief',
      brief: true,
    }));
    toast('已按所选场景预填任务提案');
  };

  const generateOutlineFromEvidenceBrief = () => {
    if (!contentBrief) {
      toast('请先填写任务提案');
      return;
    }
    const missing = missingRequiredBriefLabels(
      contentBrief,
      'evidence',
      hiddenEvidenceBriefFields(entryContext?.source)
    );
    if (missing.length) {
      toast(`请先填写必填项：${missing.join('、')}`);
      return;
    }
    const format = (entryContext?.productFormat || contentBrief.format || 'PPT').trim();
    if (!['PPT', '推文', '长图', '图'].includes(format)) {
      toast('请先选择形式：PPT、推文或长图');
      return;
    }
    fillQuick(outlineCommandFromEvidenceFormat(format));
  };

  const literatureQueryFromPage = (prefer: 'brief' | 'storyline' | 'auto' = 'auto') => {
    const fromStoryline = storylineContent.trim().slice(0, 800);
    const fromBrief = contentBrief ? literatureQueryFromBrief(contentBrief) : '';
    if (prefer === 'storyline') return fromStoryline || fromBrief;
    if (prefer === 'brief') return fromBrief || fromStoryline;
    if (state.active === 'storyline') return fromStoryline || fromBrief;
    return fromBrief || fromStoryline;
  };

  const openLiteratureRecommend = (
    source: 'brief' | 'storyline' | 'chat' = 'brief',
    chatQuery = ''
  ) => {
    if (omitsBriefLiterature(flowEntry, entryContext?.source)) {
      toast('病例内容不包含任务提案 / 文献步骤');
      return;
    }
    if (omitsLiteratureRecommend(flowEntry, entryContext?.source)) {
      toast(skippedFlowMessage(flowEntry, entryContext?.source, 'literature'));
      return;
    }

    let query = '';
    if (source === 'brief') {
      if (!contentBrief) {
        toast('请先填写任务提案');
        return;
      }
      const missing = missingRequiredBriefLabels(contentBrief);
      if (missing.length) {
        toast(`请先填写必填项：${missing.join('、')}`);
        return;
      }
      query = literatureQueryFromBrief(contentBrief) || '相关文献推荐';
    } else if (source === 'storyline') {
      query = literatureQueryFromPage('storyline');
      if (!query) {
        toast('请先填写故事线或任务提案');
        return;
      }
    } else {
      const bare = /^(检索文献|搜索文献|文献检索|search\s*literature|find\s*papers)$/i.test(chatQuery.trim());
      query = (bare ? '' : chatQuery.trim()) || literatureQueryFromPage('auto') || '相关文献推荐';
    }

    setLiteratureRecommendOpen(true);
    setLiteratureSearching(true);
    window.setTimeout(() => {
      runLiteratureSearch(query, { silent: source !== 'chat' });
      setLiteratureSearching(false);
    }, 360);
  };

  const outlinePreviewText = (outline: PptOutline | null) => {
    if (!outline) return '';
    return [outline.title, ...outline.chapters.flatMap((chapter) => chapter.pages.flatMap((page) => [page.storylinePoint, page.title, ...(page.bullets || [])]))]
      .map((item) => item?.trim())
      .filter(Boolean)
      .join(' ');
  };

  const stageLiteratureQuery = () => {
    if (state.active === 'ppt-outline') return outlinePreviewText(pptOutline);
    if (state.active === 'storyline') return storylineContent.trim();
    return [contentBrief?.goal, contentBrief?.keyMessage, contentBrief?.narrative, contentBrief?.notes]
      .filter(Boolean).join(' ');
  };

  const openPageLiteratureRecommend = (query: string) => {
    if (omitsBriefLiterature(flowEntry, entryContext?.source)) {
      toast('病例内容不包含任务提案 / 文献步骤');
      return;
    }
    if (omitsLiteratureRecommend(flowEntry, entryContext?.source)) {
      toast(skippedFlowMessage(flowEntry, entryContext?.source, 'literature'));
      return;
    }
    const text = query.trim();
    if (!text) {
      toast('请先完善本页内容，再推荐文献');
      return;
    }
    setLiteratureRecommendOpen(true);
    setLiteratureSearching(true);
    window.setTimeout(() => {
      runLiteratureSearch(text, { silent: true });
      setLiteratureSearching(false);
    }, 360);
  };

  const stageLangLabel = (stage: GenerationStage) =>
    stage === 'storyline' ? '故事线' : stage === 'outline' ? '页面脚本' : 'PPT';

  /** 手动或对话明确指定某环节语言；未明确指定的后续环节继续继承 */
  const chooseGenerationLang = (stage: GenerationStage, lang: Lang) => {
    const prev = generationLangsRef.current;
    const next = { ...prev, explicit: { ...prev.explicit, [stage]: true } };
    next[stage] = lang;
    if (stage === 'storyline' && !prev.explicit.outline) {
      next.outline = lang;
      if (!prev.explicit.ppt) next.ppt = lang;
    }
    if (stage === 'outline' && !prev.explicit.ppt && !pptDeckLangRef.current) next.ppt = lang;
    generationLangsRef.current = next;
    setGenerationLangs(next);
  };

  /** 某环节生成完成后，后续环节默认继承该环节语言 */
  const inheritGenerationLang = (stage: GenerationStage, lang: Lang) => {
    const prev = generationLangsRef.current;
    const next = { ...prev, [stage]: lang };
    if (stage === 'storyline' && !prev.explicit.outline) {
      next.outline = lang;
      if (!prev.explicit.ppt && !pptDeckLangRef.current) next.ppt = lang;
    }
    if (stage === 'outline' && !prev.explicit.ppt && !pptDeckLangRef.current) next.ppt = lang;
    generationLangsRef.current = next;
    setGenerationLangs(next);
  };

  const markPptGenerated = (lang: Lang) => {
    pptDeckLangRef.current = lang;
    setPptDeckLang(lang);
    const next = { ...generationLangsRef.current, ppt: lang };
    generationLangsRef.current = next;
    setGenerationLangs(next);
  };

  const activeNotesLang = () =>
    notesLangRef.current ?? pptDeckLangRef.current ?? generationLangsRef.current.ppt;

  /** 按 PPT 语言生成整套幻灯，备注再按备注语言转换；不改动页面脚本本身 */
  const buildDeckSlides = (outline: PptOutline, lang: Lang, accent?: string) => {
    const notesLangNow = notesLangRef.current ?? lang;
    if (lang === 'zh' && isZhSampleOutline(outline)) {
      return stampSlidesWithOutlinePageIds(
        slidesWithNotesLang(pptWithLangNotes(WORKSPACE_MOCK_PPT, 'zh').slides, notesLangNow),
        outline
      );
    }
    const source = outlineForGeneration(outline, lang);
    return slidesWithNotesLang(designFromOutline(source, accent).slides, notesLangNow);
  };

  const applyNotesLangToDeck = (lang: Lang) => {
    setPptResult((prev) => (prev ? { ...prev, slides: slidesWithNotesLang(prev.slides, lang) } : prev));
    setPptVersions((prev) =>
      prev.map((version) => ({ ...version, slides: slidesWithNotesLang(version.slides, lang) }))
    );
  };

  const openStoryline = () => {
    if (!omitsStoryline(flowEntry, entryContext?.source) &&
        (stateRef.current.active === 'brief' || (entryContext?.source === 'promo' && !storylineContent.trim()))) {
      const missing = missingRequiredBriefLabels(contentBrief ?? emptyContentBrief());
      if (missing.length) {
        if (stateRef.current.active !== 'brief') startTaskProposal();
        toast(`请先填写${missing.join('、')}`);
        return;
      }
    }
    if (requestUncategorizedConfirm('生成故事线', 'storyline')) return;
    if (isLongImageFormat(entryContext?.productFormat)) {
      setLongImageOutline({
        ...WORKSPACE_MOCK_LONG_IMAGE_OUTLINE,
        audience: contentBrief?.audience || WORKSPACE_MOCK_LONG_IMAGE_OUTLINE.audience,
        scenario: contentBrief?.scenario || WORKSPACE_MOCK_LONG_IMAGE_OUTLINE.scenario,
      });
      setSelectedLongImageTemplateId((prev) => prev ?? BLANK_IMAGE_TEMPLATE.id);
      setFlowEntry((prev) => nextLockedFlowEntry(prev, 'longImageOutline'));
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('long-image-outline')
          ? prev.tabs
          : [...prev.tabs, 'long-image-outline'],
        active: 'long-image-outline',
        longImageOutline: true,
      }));
      addMsg('ai', `长图大纲已生成，共 ${outlinePageCount(WORKSPACE_MOCK_LONG_IMAGE_OUTLINE)} 页。`, '本地 Mock');
      return;
    }
    if (omitsStoryline(flowEntry, entryContext?.source)) {
      toast(skippedFlowMessage(flowEntry, entryContext?.source, 'storyline'));
      return;
    }
    const storylineLang = generationLangsRef.current.storyline;
    setStorylineContent((prev) => {
      const localized = localizeStoryline(prev, storylineLang);
      return localized.trim() ? localized : storylineMockForLang(storylineLang);
    });
    inheritGenerationLang('storyline', storylineLang);
    setFlowEntry((prev) => nextLockedFlowEntry(prev, 'storyline'));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('storyline') ? prev.tabs : [...prev.tabs, 'storyline'],
      active: 'storyline',
      storyline: true,
    }));
  };

  const openInsightWorkspace = () => {
    setFlowEntry((prev) => nextLockedFlowEntry(prev, 'insight'));
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('insight') ? prev.tabs : [...prev.tabs, 'insight'],
      active: 'insight',
      insight: true,
    }));
  };

  const openReferenceMaterials = () => {
    setPickerTarget('workspace');
    setPickerCat('参考知识');
    setPickerMode('reference');
    setPickerOpen(true);
  };

  const runTopicInsightReport = () => {
    setFlowEntry((prev) => nextLockedFlowEntry(prev, 'insight'));
    setTopicInsightReportText(TOPIC_INSIGHT_MOCK_REPORT);
    setHotInsightReport(null);
    setRecommendedTopics([]);
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('insight') ? prev.tabs : [...prev.tabs, 'insight'],
      active: 'insight',
      insight: true,
      topicRecommendation: false,
    }));
    const basedOnAttachments =
      attachments.length > 0
        ? `已结合当前 ${attachments.length} 个附件`
        : '已根据你的生成请求';
    addMsg(
      'ai',
      `${basedOnAttachments}生成话题洞察报告，共 6 个心内科话题方向。`,
      '话题洞察'
    );
  };

  const addLiteratureToTask = (article: LiteratureArticle) => {
    if (addedLiteratureIds.includes(article.id)) return;
    const now = Date.now();
    const cat =
      pickerCat === '视觉参考' || pickerCat === '目标解读材料' || pickerCat === '其他参考知识'
        ? pickerCat
        : entryContext?.source === 'promo' || pickerCat === '参考文献'
          ? '参考文献'
          : '参考知识';
    const item: LibraryItem = {
      id: now,
      cat,
      title: article.title,
      meta: `${article.publisher} · ${article.year} · ${article.source}`,
      cms: article.source === 'CMS',
      def: false,
      referenced: true,
      addedAt: now,
      contentType: 'text',
      contentText: buildLiteratureFullText(article),
      literatureId: article.id,
    };
    setLibrary((prev) => [item, ...prev]);
    setAddedLiteratureIds((prev) => [...prev, article.id]);
    enqueueUploadingMaterial(item);
    toast(`正在添加「${article.title}」`);
  };

  const applyLongImageProduct = (templateId?: string | null, opts?: { switched?: boolean }) => {
    const outline = longImageOutline ?? WORKSPACE_MOCK_LONG_IMAGE_OUTLINE;
    if (!longImageOutline) setLongImageOutline(outline);
    if (templateId != null) setSelectedLongImageTemplateId(templateId);
    const tpl = getImageTemplate(templateId ?? selectedLongImageTemplateId);
    const named = tpl && !isBlankImageTemplate(tpl);
    const imageUrl = buildLongImageDataUrl(outline, tpl);
    const imageTitle = outline.title || (named ? tpl?.name : '长图');
    setWorkspacePreviewMaterial(null);
    setGeneratedImages([imageUrl]);
    setGeneratedImageMeta([{ copyTitle: imageTitle, copyIndex: -1, imageIndex: 0 }]);
    setSelectedImages([true]);
    setWorkspaceElementSel(null);
    setDrawerOpen(false);
    setImagePageVersionEpoch((value) => value + 1);
    setFlowEntry((prev) => nextLockedFlowEntry(prev, 'longImageOutline'));
    setState((prev) => {
      const tabs = [...prev.tabs];
      if (!tabs.includes('long-image-outline')) tabs.push('long-image-outline');
      if (!tabs.includes('visual')) tabs.push('visual');
      return {
        ...prev,
        tabs,
        active: 'visual',
        visual: true,
        longImageOutline: true,
      };
    });
    const html = opts?.switched
      ? named
        ? `已切换为「${tpl?.name}」模板并重新生成长图。`
        : '已切换为空白模板并重新生成长图。'
      : named
        ? `长图已按「${tpl?.name}」模板生成。`
        : '长图已按大纲结构生成。';
    setMessages((prev) => [
      ...prev,
      {
        role: 'ai',
        html,
        model: '本地 Mock',
        imageUrl,
        imageTitle,
        imageActionLabel: '手动编辑',
      },
    ]);
  };

  const requestUncategorizedConfirm = (text: string, via: 'quick' | 'command' | 'storyline') => {
    if (bypassUncategorizedGenerateRef.current) return false;
    const promoPpt =
      entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT';
    if (!promoPpt || !isUncategorizedGuardedCommand(text)) return false;
    const hasFiles = library.some(
      (item) => item.cat === UNCATEGORIZED_CATEGORY && (item.referenced ?? item.def)
    );
    if (!hasFiles) return false;
    pendingUncategorizedGenerateRef.current = { text, via };
    setUncategorizedGenerateOpen(true);
    return true;
  };

  const runWorkspaceMockCommand = (text: string): boolean => {
    if (text === '生成页面脚本') text = '生成PPT大纲';
    const langIntent = parseGenerationLangIntent(text);
    if (langIntent) {
      if (langIntent.stage === 'notes') {
        notesLangRef.current = langIntent.lang;
        setNotesLang(langIntent.lang);
        if (pptResult?.slides?.length) applyNotesLangToDeck(langIntent.lang);
        addMsg(
          'ai',
          `演讲者备注语言已设为${generationLangLabel(langIntent.lang)}。PPT 正文语言保持不变。`,
          '本地 Mock'
        );
        return true;
      }
      const stage = langIntent.stage ?? stageForActiveTab(stateRef.current.active);
      chooseGenerationLang(stage, langIntent.lang);
      if (!langIntent.generate) {
        addMsg(
          'ai',
          `已将${stageLangLabel(stage)}的生成语言设为${generationLangLabel(langIntent.lang)}。仅影响下一步生成，平台语言和已生成内容保持不变。`,
          '本地 Mock'
        );
        return true;
      }
      text = generationCommandFor(stage);
    }
    if (text === '查看页面脚本') {
      openPptOutlineTab();
      return true;
    }
    if (requestUncategorizedConfirm(text, 'command')) return true;
    if (/^change\s+color$/i.test(text.trim())) {
      const base = pptResult?.slides?.length
        ? pptResult
        : {
            title: WORKSPACE_MOCK_PPT.name,
            slides: pptWithLangNotes(WORKSPACE_MOCK_PPT).slides,
          };
      const target = base.slides.findIndex((slide) => slide.page === 3);
      const pageIndex = target >= 0 ? target : Math.min(2, base.slides.length - 1);
      const recolor = (slide: PptSlide) =>
        selectedPptVersionId?.startsWith('task-ppt-') ? { ...slide, svg: slide.svg?.replace(/fill="#007CBF"/gi, 'fill="#286436"') } :
          xareltoAfSlide3Green(slide);
      const slides =
        pageIndex >= 0
          ? base.slides.map((slide, index) =>
              index === pageIndex ? recolor(slide) : slide
            )
          : base.slides;
      setPptResult({ title: base.title, slides });
      setPptVersions((prev) => {
        const versions = prev.length ? prev : [pptWithLangNotes(WORKSPACE_MOCK_PPT)];
        return versions.map((version) => {
          if (prev.length && selectedPptVersionId && version.id !== selectedPptVersionId) return version;
          const versionIndex = version.slides.findIndex((slide) => slide.page === 3);
          const versionTarget = versionIndex >= 0 ? versionIndex : pageIndex;
          return {
            ...version,
            slides: version.slides.map((slide, index) =>
              index === versionTarget ? recolor(slide) : slide
            ),
          };
        });
      });
      setSelectedPptVersionId((current) => current || WORKSPACE_MOCK_PPT.id);
      if (!pptResult?.slides?.length) {
        setPptOutline((current) => current ?? resolveOutlineCitations(pptOutlineForLang(generationLangsRef.current.outline), library));
        seedPptVersionMocks();
      }
      setCreatorPptPageIndex(Math.max(pageIndex, 0));
      setPptPageVersionEpoch((value) => value + 1);
      setWorkspaceElementSel(null);
      setPreviewPanelOpen(true);
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('ppt-design') ? prev.tabs : [...prev.tabs, 'ppt-design'],
        active: 'ppt-design',
        pptOutline: true,
        pptDesign: true,
      }));
      addMsg('ai', '已将第 3 页的配色切换为绿色。', '本地 Mock');
      return true;
    }

    if (
      omitsBriefLiterature(flowEntry, entryContext?.source) &&
      (/检索文献|搜索文献|文献检索|search\s*literature|find\s*papers/i.test(text) ||
        isGenerateBriefIntent(text) ||
        text.trim() === '查看 Brief' ||
        text.trim() === '查看任务提案' ||
        text.trim() === '填写任务提案' ||
        text.trim() === '填写主KV需求')
    ) {
      toast('病例内容不包含任务提案 / 文献步骤');
      return true;
    }

    if (
      omitsLiteratureRecommend(flowEntry, entryContext?.source) &&
      /检索文献|搜索文献|文献检索|search\s*literature|find\s*papers/i.test(text)
    ) {
      toast(skippedFlowMessage(flowEntry, entryContext?.source, 'literature'));
      return true;
    }

    if (
      omitsStoryline(flowEntry, entryContext?.source) &&
      (text.trim() === '生成故事线' ||
        text.trim() === '生成故事线/大纲' ||
        text.trim() === '下一步：生成故事线' ||
        text.trim() === '下一步：生成故事线/大纲' ||
        text.trim() === '下一步：相关文献推荐')
    ) {
      toast(skippedFlowMessage(flowEntry, entryContext?.source, 'storyline'));
      return true;
    }

    if (
      omitsTopicInsight(flowEntry, entryContext?.source) &&
      (isInsightQuickAction(text) ||
        isTopicInsightGenerateIntent(text) ||
        isTopicInsightAgentIntent(text) ||
        ((text.includes('话题') || text.toLowerCase().includes('topic')) && text.includes('洞察')))
    ) {
      toast('病例内容与学术证据解读不包含话题洞察步骤');
      return true;
    }

    if (/检索文献|搜索文献|文献检索|search\s*literature|find\s*papers/i.test(text)) {
      openLiteratureRecommend('chat', text);
      return true;
    }

    if (text.trim() === '填写任务提案' || text.trim() === '填写主KV需求') {
      startTaskProposal();
      return true;
    }

    if (
      text.trim() === '生成故事线' ||
      text.trim() === '生成故事线/大纲' ||
      text.trim() === '下一步：生成故事线' ||
      text.trim() === '下一步：生成故事线/大纲'
    ) {
      openStoryline();
      return true;
    }

    if (isGenerateBriefIntent(text) || text.trim() === '查看 Brief' || text.trim() === '查看任务提案') {
      if ((text.trim() === '查看 Brief' || text.trim() === '查看任务提案') && contentBrief) {
        setState((prev) => ({
          ...prev,
          tabs: prev.tabs.includes('brief') ? prev.tabs : [...prev.tabs, 'brief'],
          active: 'brief',
          brief: true,
        }));
        return true;
      }
      runGenerateBrief(text);
      return true;
    }

    if (isTopicInsightGenerateIntent(text)) {
      runTopicInsightReport();
      return true;
    }

    const demoScriptBusy = isDemoMode() && demoScriptStep !== 'idle';

    if (!demoScriptBusy && isGenerateScriptIntent(text) && flowEntry !== 'conferencePoster') {
      const next = buildMockScriptSummary(selectedProduct?.name);
      setScriptContent(next);
      setFlowEntry((prev) => nextLockedFlowEntry(prev, 'script'));
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('copy') ? prev.tabs : [...prev.tabs, 'copy'],
        active: 'copy',
        copy: true,
      }));
      addMsg(
        'ai',
        attachments.length > 0
          ? `已结合当前 ${attachments.length} 个附件生成话术总结。`
          : '话术总结已生成。',
        '本地 Mock',
        ['提交当前话术到Veeva Vault']
      );
      return true;
    }

    if (!demoScriptBusy && isGenerateKeyVisualIntent(text)) {
      const inPosterPlanB =
        flowEntry === 'posterPlanB' || entryContext?.source === 'poster-plan-b';
      if (inPosterPlanB) {
        generatePosterPlanBKv();
        return true;
      }
      if (flowEntry === 'conferencePoster' || entryContext?.source === 'poster') {
        generateMeetingKv();
        return true;
      }
      seedVisualTasks('kv');
      publishChatImage({
        html:
          attachments.length > 0
            ? inPosterPlanB
              ? `已结合当前 ${attachments.length} 个附件生成主 KV。后续新海报将沿用当前主KV的视觉风格。`
              : `已结合当前 ${attachments.length} 个附件生成主 KV。后续海报模板和串场PPT模板将沿用当前主KV的视觉风格。`
            : inPosterPlanB
              ? '已生成本次任务的主KV。确认主KV后，可在左侧产物列表新增海报。'
            : (flowEntry === 'conferencePoster' || entryContext?.source === 'poster')
              ? '已生成本次系列会议的主KV。后续海报模板和串场PPT模板将沿用当前主KV的视觉风格。'
              : '主 KV 已生成。',
        imageUrl: MOCK_KV_VERSIONS.current.dataUrl,
        imageTitle: MOCK_KV_VERSIONS.current.title,
        assetKey: 'kv',
        actionLabel:
          flowEntry === 'conferencePoster' ||
          entryContext?.source === 'poster' ||
          inPosterPlanB
            ? '查看主KV'
            : '修改主KV',
        quick: inPosterPlanB
          ? ['新增海报']
          : flowEntry === 'conferencePoster' || entryContext?.source === 'poster'
            ? ['生成会议模板']
            : ['生成海报'],
      });
      if (
        flowEntry === 'conferencePoster' ||
        entryContext?.source === 'poster' ||
        inPosterPlanB
      ) {
        openMockImageInPreview(MOCK_KV_VERSIONS.current.dataUrl, MOCK_KV_VERSIONS.current.title, 'kv');
      }
      return true;
    }

    if (!demoScriptBusy && isEditKeyVisualIntent(text)) {
      if (!hasVisualAsset('kv')) {
        addMsg('ai', '请先输入「生成主KV」。', '本地 Mock', ['生成主KV']);
        return true;
      }
      const asset = latestVisualAsset('kv');
      openMockImageInPreview(asset.url, asset.title, 'kv');
      addMsg('ai', '已在中间区域打开主 KV。', '本地 Mock');
      return true;
    }

    const isPosterWorkspace =
      flowEntry === 'conferencePoster' || entryContext?.source === 'poster';
    const isPosterPlanBWorkspace =
      flowEntry === 'posterPlanB' || entryContext?.source === 'poster-plan-b';
    const isPosterPlanCWorkspace =
      flowEntry === 'posterPlanCKv' ||
      flowEntry === 'posterPlanCDirect' ||
      entryContext?.source === 'poster-plan-c';

    if (
      !demoScriptBusy &&
      isPosterPlanBWorkspace &&
      /进入海报\/?图片列表|查看海报列表|返回海报列表/.test(text.replace(/\s+/g, ''))
    ) {
      setContextPanelOpen(true);
      if (posterPlanB.currentRequestId) openPosterPlanBItem(posterPlanB.currentRequestId);
      else addMsg('ai', '海报列表在左侧产物列表中。确认主KV后，可点击「新增海报」。', '本地 Mock', ['新增海报']);
      return true;
    }

    if (
      !demoScriptBusy &&
      isPosterPlanCWorkspace &&
      /进入海报\/?图片列表|查看海报列表|返回海报列表/.test(text.replace(/\s+/g, ''))
    ) {
      openPosterPlanCList();
      return true;
    }

    if (
      !demoScriptBusy &&
      isPosterPlanBWorkspace &&
      /填写(新的?)?海报信息|新增海报|创建海报/.test(text.replace(/\s+/g, ''))
    ) {
      if (!posterPlanB.mainKvUrl) {
        addMsg('ai', '请先确认主KV，再新增海报。', '本地 Mock', ['生成主KV']);
        return true;
      }
      startNewPosterPlanB();
      addMsg('ai', '已打开新海报信息表单。您可以上传文件，也可以直接填写文本。', '本地 Mock');
      return true;
    }

    if (
      !demoScriptBusy &&
      isPosterPlanCWorkspace &&
      /新增海报|新增图片|填写(新的?)?海报|创建海报/.test(text.replace(/\s+/g, ''))
    ) {
      startNewPosterPlanC();
      return true;
    }

    if (
      !demoScriptBusy &&
      isPosterPlanCWorkspace &&
      (isGenerateConferencePosterIntent(text) || isGenerateSessionPosterIntent(text))
    ) {
      generatePosterPlanC();
      return true;
    }

    if (
      !demoScriptBusy &&
      isPosterPlanBWorkspace &&
      (isGenerateConferencePosterIntent(text) || isGenerateSessionPosterIntent(text))
    ) {
      generatePosterPlanB();
      return true;
    }

    if (!demoScriptBusy && isPosterWorkspace && isGenerateMeetingTemplatesIntent(text)) {
      const kvCandidate =
        meetingMaterials.kvCandidates.find(
          (item) => item.id === meetingMaterials.selectedKvId || item.id === meetingMaterials.activeKvCandidateId
        ) || meetingMaterials.kvCandidates[0];
      const kvUrl = meetingMaterials.mainKvUrl || kvCandidate?.url;
      if (!kvUrl) {
        addMsg('ai', '请先生成并确认一个主KV方案。', '本地 Mock', ['生成主KV']);
        return true;
      }
      const wantsPpt = /串场PPT模板/.test(text.replace(/\s+/g, ''));
      setMeetingMaterials((prev) => ({
        ...prev,
        mainKvUrl: prev.mainKvUrl || kvUrl,
        selectedKvId: prev.selectedKvId || kvCandidate?.id || prev.activeKvCandidateId,
        templatesReady: true,
        templateTab: wantsPpt ? 'ppt' : 'poster',
      }));
      openMeetingTemplates(wantsPpt ? 'ppt' : 'poster');
      addMsg(
        'ai',
        '已基于当前主KV生成会议模板，包括系列海报模板和串场PPT模板。后续新增的会议场次将共用这套视觉风格。',
        '本地 Mock',
        ['新增场次', '查看会议模板']
      );
      return true;
    }

    if (!demoScriptBusy && isPosterWorkspace && isViewMeetingTemplatesIntent(text)) {
      if (!meetingMaterials.templatesReady) {
        addMsg('ai', '请先输入「生成会议模板」。', '本地 Mock', ['生成会议模板']);
        return true;
      }
      openMeetingTemplates(meetingMaterials.templateTab);
      addMsg('ai', '已打开会议模板。', '本地 Mock', ['新增场次']);
      return true;
    }

    if (!demoScriptBusy && isPosterWorkspace && isAddMeetingSessionIntent(text)) {
      if (!meetingMaterials.mainKvUrl) {
        addMsg('ai', '请先确认主KV。', '本地 Mock');
        return true;
      }
      if (!meetingMaterials.templatesReady) {
        addMsg('ai', '请先生成会议模板，再填写会议信息。', '本地 Mock', ['生成会议模板']);
        return true;
      }
      beginMeetingInfoForm();
      addMsg('ai', '请填写场次名称，然后下载会议信息模板并上传。', '本地 Mock');
      return true;
    }

    if (!demoScriptBusy && isPosterWorkspace && isViewAllSessionsIntent(text)) {
      const names = meetingMaterials.sessions
        .map((item) => item.name.trim())
        .filter(Boolean)
        .map((name) => `「${name}」`)
        .join('、');
      if (!names) {
        addMsg('ai', '请先上传会议信息。', '本地 Mock', ['上传会议信息']);
        return true;
      }
      addMsg(
        'ai',
        `已填写的场次：${names}。会议海报和串场幻灯在左侧场次列表中。`,
        '本地 Mock',
        ['上传会议信息']
      );
      return true;
    }

    if (!demoScriptBusy && isPosterWorkspace) {
      const namedSession = parseViewSessionIntent(text);
      if (namedSession) {
        const found = meetingMaterials.sessions.find((item) => item.name === namedSession);
        if (!found) {
          addMsg('ai', `尚未创建「${namedSession}」。`, '本地 Mock', ['新增场次']);
          return true;
        }
        if (!found.info) {
          openMeetingInfoForm(found.id);
        } else {
          setMeetingMaterials((prev) => ({
            ...prev,
            currentSessionId: found.id,
            showAllSessions: false,
            sessionTab: 'info',
            infoFormOpen: false,
          }));
          openMeetingSessions({ tab: 'info' });
        }
        addMsg('ai', `已切换到「${namedSession}」。`, '本地 Mock', meetingSessionChips({
          ...meetingMaterials,
          currentSessionId: found.id,
        }));
        return true;
      }
    }

    if (!demoScriptBusy && isPosterWorkspace && (isUploadMeetingInfoIntent(text) || isFillMeetingInfoIntent(text))) {
      const session = currentMeetingSession(meetingMaterials);
      if (!meetingMaterials.mainKvUrl || !meetingMaterials.templatesReady) {
        addMsg('ai', '请先确认主KV并生成会议模板。', '本地 Mock', ['生成会议模板']);
        return true;
      }
      if (session) openMeetingInfoForm(session.id);
      else openMeetingInfoForm();
      addMsg('ai', '请填写场次名称，然后下载会议信息模板并上传。', '本地 Mock');
      return true;
    }

    if (!demoScriptBusy && isPosterWorkspace && isGenerateSessionPosterIntent(text)) {
      const session = currentMeetingSession(meetingMaterials);
      if (!session || !session.name.trim() || !session.infoParsed || !session.info) {
        if (!session) beginMeetingInfoForm();
        else openMeetingInfoForm(session.id);
        addMsg('ai', '请先填写场次名称，下载会议信息模板并上传，再生成会议海报。', '本地 Mock');
        return true;
      }
      if (!session.posterRatio) {
        updateCurrentMeetingSession({ posterRatio: '智能' });
      }
      const posterUrl = buildSessionPosterDataUrl(session.name, session.info);
      updateCurrentMeetingSession({ posterReady: true, posterUrl, posterUpdateReasons: [] });
      setGeneratedImages((prev) => (prev.includes(posterUrl) ? prev : [...prev, posterUrl]));
      openMeetingSessions({ tab: 'poster' });
      addMsg(
        'ai',
        '已基于系列主KV、海报模板和当前场次信息生成会议海报。您可以继续编辑海报，或生成本场会议的串场PPT。',
        '本地 Mock',
        session.pptReady ? ['新增场次', '查看会议模板'] : ['生成会议串场PPT', '新增场次']
      );
      return true;
    }

    if (!demoScriptBusy && isPosterWorkspace && isGenerateSessionPptIntent(text)) {
      const session = currentMeetingSession(meetingMaterials);
      if (!session || !session.name.trim() || !session.infoParsed || !session.info) {
        if (!session) beginMeetingInfoForm();
        else openMeetingInfoForm(session.id);
        addMsg('ai', '请先填写场次名称，下载会议信息模板并上传，再生成会议串场PPT。', '本地 Mock');
        return true;
      }
      if (!session.posterRatio) {
        updateCurrentMeetingSession({ posterRatio: '智能' });
      }
      updateCurrentMeetingSession({
        pptReady: true,
        pptSlides: buildSessionPptSlides(session.name, session.info),
        pptUpdateReasons: [],
      });
      openMeetingSessions({ tab: 'ppt' });
      addMsg(
        'ai',
        '已根据当前场次的会议名称、专家和议程信息生成串场PPT，并沿用系列主KV和串场PPT模板的视觉风格。',
        '本地 Mock',
        session.posterReady ? ['新增场次', '查看会议模板'] : ['生成会议海报', '新增场次']
      );
      return true;
    }

    if (!demoScriptBusy && isGenerateConferencePosterIntent(text) && !isPosterWorkspace) {
      const hasKeyVisual = hasVisualAsset('kv');
      seedVisualTasks('poster');
      publishChatImage({
        html: hasKeyVisual
          ? '已根据主 KV 延展生成会议海报。'
          : '会议海报已生成。',
        imageUrl: MOCK_POSTER_VERSIONS.current.dataUrl,
        imageTitle: MOCK_POSTER_VERSIONS.current.title,
        assetKey: 'poster',
        actionLabel: '修改海报',
      });
      return true;
    }

    if (!demoScriptBusy && isEditConferencePosterIntent(text)) {
      if (!hasVisualAsset('poster')) {
        addMsg('ai', '请先输入「生成海报」。', '本地 Mock', ['生成海报']);
        return true;
      }
      const asset = latestVisualAsset('poster');
      openMockImageInPreview(asset.url, asset.title, 'poster');
      addMsg('ai', '已在中间区域打开会议海报。', '本地 Mock');
      return true;
    }

    if (!demoScriptBusy && isAdaptPosterMobileIntent(text)) {
      if (!hasVisualAsset('poster')) {
        addMsg('ai', '请先生成会议海报，再使用「一键手机」。', '本地 Mock', ['生成海报']);
        return true;
      }
      seedVisualTasks('mobile');
      publishChatImage({
        html: '已将会议海报适配为手机竖版。',
        imageUrl: MOCK_MOBILE_VERSIONS.current.dataUrl,
        imageTitle: MOCK_MOBILE_VERSIONS.current.title,
        assetKey: 'mobile',
        actionLabel: '修改手机版',
        quick: ['提交当前版本到Veeva Vault'],
      });
      return true;
    }

    const command = text.replace(/\s+/g, '').toLowerCase();
    const newPromo = entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT'
      && currentSessionId !== STORYLINE_DEMO_SESSION_ID;
    const taskOutline = () => {
      const outlineLang = generationLangsRef.current.outline;
      const preset = resolveOutlineCitations(
        outlineForGeneration(pptOutlineForLang(outlineLang), outlineLang),
        library
      );
      return entryContext?.source === 'promo' ? withPromoPageComplianceSamples(preset, outlineLang) : preset;
    };
    const workingVersion = pptVersions.find((version) => version.id === selectedPptVersionId && version.id.startsWith('task-ppt-'));

    if (
      /参考模板.*(更改|修改|调整|替换).*(当前)?ppt.*(样式|风格)/.test(command) ||
      /(更改|修改|调整|替换).*(当前)?ppt.*(样式|风格).*参考模板/.test(command)
    ) {
      const isEnglishPpt =
        selectedPptVersionId === WORKSPACE_MOCK_PPT_EN.id ||
        selectedPptVersionId === WORKSPACE_MOCK_PPT_RESTYLED_EN.id;
      const restyledPpt = workingVersion && pptResult ? {
        ...workingVersion, slides: pptResult.slides.map((slide) => ({
          ...slide, svg: slide.svg?.replace(/#fbfdff/gi, '#f4fbf8').replace(/#14354a/gi, '#155452').replace(/#007cbf/gi, '#197d70'),
        })),
      } : isEnglishPpt
        ? WORKSPACE_MOCK_PPT_RESTYLED_EN
        : WORKSPACE_MOCK_PPT_RESTYLED;
      setPptVersions([restyledPpt]);
      setSelectedPptVersionId(restyledPpt.id);
      setPptResult({
        title: pptOutline?.title || WORKSPACE_MOCK_PPT_OUTLINE.title,
        slides: restyledPpt.slides,
      });
      if (!workingVersion) seedPptVersionMocks();
      setCreatorPptPageIndex(0);
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('ppt-design') ? prev.tabs : [...prev.tabs, 'ppt-design'],
        active: 'ppt-design',
        pptOutline: true,
        pptDesign: true,
      }));
      addMsg(
        'ai',
        workingVersion ? '已将当前页面的模板配色切换为青绿。' : '已参考模板重新设计当前 PPT：配色切换为深青渐变与金色强调，版式调整为左侧章节编号加右侧信息卡布局。',
        '本地 Mock'
      );
      return true;
    }

    if (
      /(将|把)?当前ppt翻译成英文/.test(command) ||
      /翻译.*ppt.*英文/.test(command) ||
      /ppt.*翻译.*英文/.test(command)
    ) {
      if (workingVersion && pptResult && pptOutline) {
        const translate = (value: string) => {
          const localized = translateUi(value);
          return selectedProduct ? localized.replaceAll(selectedProduct.name, selectedProduct.en) : localized;
        };
        const translated = designFromOutline({
          ...pptOutline, title: translate(pptResult.title || pptOutline.title), scenario: translate(pptOutline.scenario),
          chapters: [{ id: 'translation', title: '', pages: pptResult.slides.map((slide, i) => ({
            id: String(i), title: translate(slide.title), bullets: slide.bullets.map(translate),
            speakerNotes: translate(slide.speakerNotes || ''),
          })) }],
        });
        setPptVersions((prev) => [...prev, translated]);
        setSelectedPptVersionId(translated.id);
        setPptResult({ title: translated.name, slides: translated.slides });
        markPptGenerated('en');
        notesLangRef.current = null;
        setNotesLang(null);
        addMsg('ai', `已生成 ${translated.slides.length} 页英文演示版本。内置词表覆盖的内容已翻译，自定义文字保留原文供核对。`);
        return true;
      }
      markPptGenerated('en');
      notesLangRef.current = null;
      setNotesLang(null);
      setPptOutline(WORKSPACE_MOCK_PPT_OUTLINE_EN);
      setPptVersions([WORKSPACE_MOCK_PPT_EN]);
      setSelectedPptVersionId(WORKSPACE_MOCK_PPT_EN.id);
      setPptResult({
        title: WORKSPACE_MOCK_PPT_OUTLINE_EN.title,
        slides: WORKSPACE_MOCK_PPT_EN.slides,
      });
      seedPptVersionMocks();
      setCreatorPptPageIndex(0);
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('ppt-design') ? prev.tabs : [...prev.tabs, 'ppt-design'],
        active: 'ppt-design',
        pptOutline: true,
        pptDesign: true,
      }));
      addMsg(
        'ai',
        `当前 PPT 已翻译为英文版，共 ${WORKSPACE_MOCK_PPT_EN.slides.length} 页。中间预览区域已切换为英文内容。`,
        '本地 Mock'
      );
      return true;
    }

    if (/(生成|创建|制作).*ppt.*大纲/.test(command)) {
      setWorkspacePreviewMaterial((current) =>
        current?.cat === '生成图片' && current.contentType === 'image' ? current : null
      );
      if (newPromo && !pptOutline && missingRequiredBriefLabels(contentBrief ?? emptyContentBrief()).length) {
        startTaskProposal();
        toast('请先完成任务提案。');
        return true;
      }
      const outlineLang = generationLangsRef.current.outline;
      const outline = outlineForGeneration(pptOutline || taskOutline(), outlineLang);
      inheritGenerationLang('outline', outlineLang);
      setPptOutline(outline);
      setPptWizard(null);
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('ppt-outline') ? prev.tabs : [...prev.tabs, 'ppt-outline'],
        active: 'ppt-outline',
        pptOutline: true,
      }));
      addMsg(
        'ai',
        `页面脚本已生成，共 ${outlinePageCount(outline)} 页。`,
        '本地 Mock'
      );
      return true;
    }

    if (
      command === '只生成修改页PPT' ||
      command === '全部重新生成PPT' ||
      /(生成|创建|制作).*ppt/.test(command)
    ) {
      setWorkspacePreviewMaterial((current) =>
        current?.cat === '生成图片' && current.contentType === 'image' ? current : null
      );
      if (newPromo && !pptOutline && missingRequiredBriefLabels(contentBrief ?? emptyContentBrief()).length) {
        startTaskProposal();
        toast('请先完成任务提案。');
        return true;
      }
      const outline = pptOutline || taskOutline();
      const template = allPptTemplates.find((item) => item.id === selectedPptTemplateId);
      const accent = template?.isBlank ? undefined : template?.accent;
      const templateChanged =
        Boolean(pptOutlineGenSnapshot) &&
        (pptOutlineGenSnapshot?.templateId ?? null) !== (selectedPptTemplateId ?? null);
      const wantPartial =
        command === '只生成修改页PPT' &&
        Boolean(pptResult?.slides?.length) &&
        !templateChanged;
      if (wantPartial && pptResult?.slides?.length) {
        const diff = diffOutlineAgainstSnapshot(outline, pptOutlineGenSnapshot);
        const deckLang = pptDeckLangRef.current ?? generationLangsRef.current.ppt;
        const slides = slidesWithNotesLang(
          mergePartialPptFromOutline(
            outlineForGeneration(outline, deckLang),
            pptResult.slides,
            diff.changedIds,
            accent || '#007CBF'
          ),
          notesLangRef.current ?? deckLang
        );
        const title = generatedDeckTitle(outline, selectedProduct?.name) || pptResult.title || outline.title;
        setPptOutline(outline);
        setPptResult({ title, slides });
        setPptVersions((prev) =>
          prev.map((version) =>
            version.id === selectedPptVersionId || (!selectedPptVersionId && version.id === prev[0]?.id)
              ? { ...version, slides, coverDataUrl: slides[0]?.imageUrl || version.coverDataUrl }
              : version
          )
        );
        setPptOutlineGenSnapshot(captureOutlineGenSnapshot(outline, selectedPptTemplateId));
        setModificationTasks((prev) =>
          prev.filter((task) => {
            if (!isPptDesignModificationTask(task) || task.pageIndex == null) return true;
            const page = outline.chapters.flatMap((chapter) => chapter.pages)[task.pageIndex];
            return page ? !diff.changedIds.has(page.id) : false;
          })
        );
        setPptPageVersionEpoch((value) => value + 1);
        setCreatorPptPageIndex(0);
        setState((prev) => ({
          ...prev,
          tabs: prev.tabs.includes('ppt-design') ? prev.tabs : [...prev.tabs, 'ppt-design'],
          active: 'ppt-design',
          pptOutline: true,
          pptDesign: true,
        }));
        const regenCount = diff.changedIds.size;
        addMsg(
          'ai',
          regenCount > 0
            ? `已按页面脚本局部更新 PPT：重新生成 ${regenCount} 页，其余页保持原样，共 ${slides.length} 页。`
            : `已按页面脚本同步 PPT 页序与删减，未改内容的页保持原样，共 ${slides.length} 页。`,
          '本地 Mock'
        );
        return true;
      }
      if (command === '只生成修改页PPT' && templateChanged) {
        toast('已更换模板，请使用「全部重新生成」');
        return true;
      }
      const usesOriginalSample = isZhSampleOutline(outline);
      const deckLang = generationLangsRef.current.ppt;
      const slides = buildDeckSlides(outline, deckLang, accent);
      const version = usesOriginalSample && deckLang === 'zh'
        ? { ...WORKSPACE_MOCK_PPT, slides }
        : { ...designFromOutline(outlineForGeneration(outline, deckLang), accent), slides };
      markPptGenerated(deckLang);
      setPptOutline(outline);
      setPptVersions([version]);
      setSelectedPptVersionId(version.id);
      setPptResult({ title: version.name, slides: version.slides });
      setPptOutlineGenSnapshot(captureOutlineGenSnapshot(outline, selectedPptTemplateId));
      setCreatorPptPageIndex(0);
      if (usesOriginalSample) seedPptVersionMocks();
      else {
        setModificationTasks((prev) => prev.filter((task) => !isPptDesignModificationTask(task)));
        setPptPageVersionEpoch((value) => value + 1);
      }
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('ppt-design') ? prev.tabs : [...prev.tabs, 'ppt-design'],
        active: 'ppt-design',
        pptOutline: true,
        pptDesign: true,
      }));
      addMsg(
        'ai',
        `《${version.name}》已生成，共 ${version.slides.length} 页。`,
        '本地 Mock'
      );
      return true;
    }

    if (/(生成|创建|制作).*长图大纲/.test(command) || command === '长图大纲') {
      setWorkspacePreviewMaterial((current) =>
        current?.cat === '生成图片' && current.contentType === 'image' ? current : null
      );
      setLongImageOutline({
        ...WORKSPACE_MOCK_LONG_IMAGE_OUTLINE,
        audience: contentBrief?.audience || WORKSPACE_MOCK_LONG_IMAGE_OUTLINE.audience,
        scenario: contentBrief?.scenario || WORKSPACE_MOCK_LONG_IMAGE_OUTLINE.scenario,
      });
      setSelectedLongImageTemplateId((prev) => prev ?? BLANK_IMAGE_TEMPLATE.id);
      setFlowEntry((prev) => nextLockedFlowEntry(prev, 'longImageOutline'));
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('long-image-outline')
          ? prev.tabs
          : [...prev.tabs, 'long-image-outline'],
        active: 'long-image-outline',
        longImageOutline: true,
      }));
      addMsg(
        'ai',
        `长图大纲已生成，共 ${outlinePageCount(WORKSPACE_MOCK_LONG_IMAGE_OUTLINE)} 页。`,
        '本地 Mock'
      );
      return true;
    }

    if (/(生成|创建|制作).*图文大纲/.test(command) || command === '图文大纲') {
      setWorkspacePreviewMaterial((current) =>
        current?.cat === '生成图片' && current.contentType === 'image' ? current : null
      );
      setArticleOutline(WORKSPACE_MOCK_ARTICLE_OUTLINE);
      setFlowEntry((prev) => nextLockedFlowEntry(prev, 'articleOutline'));
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('article-outline') ? prev.tabs : [...prev.tabs, 'article-outline'],
        active: 'article-outline',
        articleOutline: true,
      }));
      addMsg(
        'ai',
        `推文大纲已生成，共 ${WORKSPACE_MOCK_ARTICLE_OUTLINE.chapters.length} 个章节。`,
        '本地 Mock'
      );
      return true;
    }

    if (/(生成|创建|制作).*图文/.test(command)) {
      setWorkspacePreviewMaterial((current) =>
        current?.cat === '生成图片' && current.contentType === 'image' ? current : null
      );
      setRichTextContent(WORKSPACE_MOCK_RICH_TEXT);
      setFlowEntry((prev) => nextLockedFlowEntry(prev, 'articleOutline'));
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('rich-text') ? prev.tabs : [...prev.tabs, 'rich-text'],
        active: 'rich-text',
        richText: true,
      }));
      addMsg(
        'ai',
        '病例解读已生成。',
        '本地 Mock'
      );
      return true;
    }

    if (/(生成|创建|制作).*长图/.test(command)) {
      applyLongImageProduct(selectedLongImageTemplateId);
      return true;
    }

    if (/(生成|创建|制作).*(p?图片|配图|海报)/.test(command)) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          html: '图片已生成。',
          model: '本地 Mock',
          imageUrl: WORKSPACE_MOCK_IMAGE.dataUrl,
          imageTitle: WORKSPACE_MOCK_IMAGE.title,
          imageActionLabel: '修改此图片',
        },
      ]);
      return true;
    }

    return false;
  };

  const send = () => {
    if (chatFileReads.current) {
      toast('附件正在读取，请稍后发送。');
      return;
    }
    let text = inputValue.trim();
    if (speech.listening) {
      const interim = speech.interimTranscript.trim();
      if (interim) {
        text = `${voiceBaseRef.current}${
          voiceBaseRef.current && !voiceBaseRef.current.endsWith(' ') ? ' ' : ''
        }${interim}`.trim();
        voiceBaseRef.current = text;
        setInputValue(text);
      } else {
        text = voiceBaseRef.current.trim() || text;
      }
      speech.stop();
    }
    if (!text || workspaceElementBusy) return;
    if (composerIntake) {
      addMsg('user', text, selectedModel);
      setInputValue('');
      voiceBaseRef.current = '';
      setSelectedPrompt('');
      setAttachments([]);
      const parsed = parseComposerConfirmation(text);
      if (!parsed) {
        addMsg('ai', COMPOSER_INTAKE_REMINDER, '本地 Mock');
        return;
      }
      if (parsed.source === 'insight') {
        addMsg(
          'ai',
          '话题洞察这次先不进入流程。请改成其他场景，例如：<strong>确认场景：医学与推广，产物格式：PPT</strong>',
          '本地 Mock'
        );
        return;
      }
      if (parsed.source === 'poster-plan-c' || parsed.source === 'poster-plan-b') {
        setComposerIntake(false);
        setComposerEntry(false);
        setComposerScene('insight');
        setComposerFormat('海报');
        setContextPanelOpen(true);
        setPreviewPanelOpen(true);
        setEntryContext({ intent: 'visual', source: 'insight', entryLabel: '海报' });
        setFlowEntry(null);
        setState({ ...emptyWorkspaceState(), active: null });
        setImageStudio(emptyImageStudio());
        setTaskTitle('海报');
        if (!selectedProduct) setProductPickerOpen(true);
        addMsg('ai', '已进入海报工作台。请描述生成单张、多张、系列海报或主 KV 的需求。', '本地 Mock');
        return;
      }
      const seed = composerSeedPromptRef.current.trim();
      const userTexts = [
        ...(seed ? [seed] : []),
        ...messages.filter((item) => item.role === 'user').map((item) => item.html),
      ];
      const brief = briefFromConversation(userTexts, parsed);
      const category = composerMaterialCategory(parsed.source);
      const productFormat: ProductFormat | undefined =
        parsed.format === 'PPT' || parsed.format === '推文' || parsed.format === '长图'
          ? parsed.format
          : parsed.format === '海报' || parsed.format === '主KV'
            ? '长图'
            : undefined;
      setComposerIntake(false);
      setComposerScene(parsed.source);
      setComposerFormat(parsed.format);
      setContextPanelOpen(true);
      setPreviewPanelOpen(true);
      setPreviewChatSwapped(false);
      setEntryContext({
        intent:
          parsed.source === 'more' || parsed.format === '视频'
            ? 'video'
            : parsed.format === '推文'
              ? 'copy'
              : productFormat === '长图' || parsed.source === 'poster' || parsed.source === 'poster-plan-c'
                ? 'visual'
                : 'ppt',
        source: parsed.source,
        productFormat,
        entryLabel: parsed.sceneLabel,
      });
      setFlowEntry('brief');
      setContentBrief(brief);
      syncBriefToLibrary(brief, parsed.source);
      setState({
        ...emptyWorkspaceState(),
        tabs: ['brief'],
        active: 'brief',
        brief: true,
      });
      setTaskTitle(`${parsed.sceneLabel} · ${parsed.formatLabel}`);
      setTitleLocked(true);
      setLibrary((prev) =>
        prev.flatMap((item) => {
          if (item.cat !== UNCLASSIFIED_CATEGORY || item.def) return [item];
          const alreadyFiled = prev.some(
            (other) => other.id !== item.id && other.title === item.title && other.cat !== UNCLASSIFIED_CATEGORY
          );
          if (alreadyFiled) return [];
          return [{ ...item, cat: category }];
        })
      );
      addMsg(
        'ai',
        `已确认业务场景「${parsed.sceneLabel}」，产物格式「${parsed.formatLabel}」。任务提案已按你的第一条描述自动填写，可在中间继续改。未分类素材已归入「${category}」。`,
        '本地 Mock'
      );
      return;
    }
    const isConferencePosterCommand =
      isGenerateKeyVisualIntent(text) ||
      isEditKeyVisualIntent(text) ||
      isGenerateConferencePosterIntent(text) ||
      isEditConferencePosterIntent(text) ||
      isAdaptPosterMobileIntent(text) ||
      isGenerateMeetingTemplatesIntent(text) ||
      isAddMeetingSessionIntent(text) ||
      isUploadMeetingInfoIntent(text) ||
      isFillMeetingInfoIntent(text) ||
      isGenerateSessionPosterIntent(text) ||
      isGenerateSessionPptIntent(text) ||
      isViewAllSessionsIntent(text) ||
      isViewMeetingTemplatesIntent(text) ||
      Boolean(parseViewSessionIntent(text));
    const isScriptCommand = isGenerateScriptIntent(text);
    const isChangeColorCommand = /^change\s+color$/i.test(text);
    if (workspaceElementSel && !isConferencePosterCommand && !isScriptCommand && !isChangeColorCommand) {
      void applyWorkspaceElementAi(text, promptEditScope);
      return;
    }
    if (workspaceElementSel && (isConferencePosterCommand || isScriptCommand || isChangeColorCommand)) {
      setWorkspaceElementSel(null);
    }
    if (entryContext?.source === 'insight') {
      enqueuePosterTurn(text);
      return;
    }
    const scopedText = formatScopedUserPrompt(text);
    addMsg('user', scopedText, selectedModel);
    setInputValue('');
    voiceBaseRef.current = '';
    setSelectedPrompt('');
    setAttachments([]);
    if (entryContext?.source === 'more') {
      addMsg('ai', replyForVideoStudio(text, aiVideoFocus), '本地 Mock');
      return;
    }
    if (runWorkspaceMockCommand(text)) return;
    if (runDemoScenarioScript(text, { addUserMessage: false })) return;
    if (visualWizard?.active && handleVisualWizardReply(text)) return;
    if (pptWizard?.active && handlePptWizardReply(text, inputValue.trim())) return;
    if (text.includes('查看大纲')) {
      openPptOutlineTab();
      return;
    }
    if (shouldPreferVisualFlow(entryContext, text)) {
      const templateHint =
        entryContext?.intent === 'visual-template' ? entryContext.templateTitle : undefined;
      startVisualFlow(text, { skipUserMsg: true, templateHint });
      return;
    }
    dispatchUserIntent(text, true);
  };

  const startVoiceInput = () => {
    if (workspaceElementBusy) return;
    if (!speech.supported) {
      toast('当前浏览器不支持语音输入，请使用 Chrome / Edge');
      return;
    }
    voiceBaseRef.current = inputValue.trim();
    const ok = speech.start();
    if (!ok) toast('无法启动语音识别，请检查麦克风权限');
  };

  const stopVoiceInput = () => {
    speech.stop();
    const interim = speech.interimTranscript.trim();
    if (interim) {
      const next = `${voiceBaseRef.current}${voiceBaseRef.current && !voiceBaseRef.current.endsWith(' ') ? ' ' : ''}${interim}`;
      voiceBaseRef.current = next;
      setInputValue(next);
    }
  };

  const clearLoadingMessages = () => {
    setMessages((prev) => prev.filter((m) => !m.loading));
  };

  const showLoading = (title: string) => {
    const statusLine = '正在生成，请稍候…';
    const modelLabel = selectedModel;
    setMessages((prev) => [
      ...prev.filter((m) => !m.loading),
      {
        role: 'ai',
        html: `<div class="agent-card"><strong>${title}</strong><div class="progress"><div class="bar" style="width:78%"></div></div><div class="small">${statusLine}</div></div>`,
        model: modelLabel,
        loading: true,
      },
    ]);
  };

  const notifyMockIfNeeded = (_meta?: { mockUsed?: boolean }) => {};

  const runWithAi = async (
    title: string,
    fn: () => Promise<void>,
    onRetry?: () => void
  ) => {
    if (isGenerating) {
      toast('请等待当前 AI 生成完成');
      return;
    }
    try {
      await api.waitForApiHealth(6, 300);
    } catch {
      toast('当前无法完成生成，请稍后重试');
      return;
    }
    setIsGenerating(true);
    showLoading(title);
    try {
      await fn();
      addTokenUsage(userRole, 800 + Math.round(Math.random() * 1600));
      clearLoadingMessages();
      lastAiRetryRef.current = null;
    } catch (e) {
      clearLoadingMessages();
      const msg = e instanceof Error ? e.message : '生成失败';
      lastAiRetryRef.current = onRetry ?? null;
      addMsg('ai', `<span class="workspace-error-message">生成失败：${msg}</span>`, 'DeepSeek-V3.1', ['重试']);
      toast(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const retryLastAi = () => {
    const retry = lastAiRetryRef.current;
    if (!retry) {
      toast('暂无失败任务可重试');
      return;
    }
    retry();
  };

  const executeHotInsightReportSkill = (userNote = '') => {
    const hotMaterials = getTaskHotInsightMaterials(library);
    void runWithAi(
      '正在生成话题洞察报告',
      async () => {
        const result = await api.generateInsight(library, userNote);
        notifyMockIfNeeded(result);
        const report = buildHotInsightReport({
          hotMaterials,
          allMaterials: getTaskMaterials(library),
          userNote,
          apiTopics: result.topics,
          apiSummary: result.summary || '',
        });
        const topicItems = reportTopicsToTopicItems(report);
        setHotInsightReport(report);
        setRecommendedTopics([]);
        setTopics(topicItems);
        setInsightSummary(report.summary);
        setSelectedTopics(topicItems.map((_, i) => i < 2));
        setState((prev) => ({ ...prev, insight: true, topicRecommendation: false, active: 'insight' }));
        addTab('insight');
        addMsg(
          'ai',
          `已使用热点洞察素材：${report.usedHotMaterials.join('、')}。共生成 <strong>${topicItems.length}</strong> 个话题方向，完整报告已展示在右侧「话题洞察」Tab。建议下一步：生成文案、配图或 PPT 大纲。`,
          'DeepSeek-V3.1｜Hot Insight Report',
          ['生成文案', '直接生成图片', '生成PPT大纲', '直接生成视频']
        );
      },
      () => executeHotInsightReportSkill(userNote)
    );
  };

  const executeTopicRecommendationSkill = (
    userNote = '',
    opts?: { skipUserMsg?: boolean }
  ) => {
    addMsg(
      'ai',
      '好的，我将基于当前任务中已添加的素材生成话题推荐。由于本次未提供专门的热点洞察材料，结果将更侧重品牌资料、参考知识与当前内容资产中的可传播主题。',
      'DeepSeek-V3.1'
    );
    void runWithAi(
      '正在生成话题推荐',
      async () => {
        const result = await api.generateInsight(library, userNote);
        notifyMockIfNeeded(result);
        const recommendations = buildTopicRecommendations({
          materials: getTaskMaterials(library),
          userNote,
          apiTopics: result.topics,
        });
        const topicItems = recommendationsToTopicItems(recommendations);
        setRecommendedTopics(recommendations);
        setHotInsightReport(null);
        setTopics(topicItems);
        setInsightSummary('');
        setSelectedTopics(topicItems.map((_, i) => i < 2));
        setState((prev) => ({
          ...prev,
          topicRecommendation: true,
          insight: false,
          active: 'topic-recommendation',
        }));
        addTab('topic-recommendation');
        addMsg(
          'ai',
          `本次未使用热点洞察素材，已基于任务已有素材生成 <strong>${recommendations.length}</strong> 条话题推荐。请在右侧「话题推荐」中勾选后继续生成文案、PPT 或图片。`,
          'DeepSeek-V3.1｜Topic Recommendation',
          ['基于所选话题生成文案', '基于所选话题生成PPT大纲', '基于所选话题生成图片']
        );
      },
      () => executeTopicRecommendationSkill(userNote, { skipUserMsg: true })
    );
  };

  const runTopicInsightAgent = (
    userNote = '',
    opts?: { skipUserMsg?: boolean; forceSkill?: 'A' | 'B' }
  ) => {
    if (omitsTopicInsight(flowEntry, entryContext?.source)) {
      toast('病例内容与学术证据解读不包含话题洞察步骤');
      return;
    }
    setFlowEntry((prev) => nextLockedFlowEntry(prev, 'insight'));
    const note = userNote.replace(/^基于素材生成话题洞察[：:]?\s*/i, '').trim() || userNote;
    if (!opts?.skipUserMsg) {
      addMsg('user', userNote || '基于素材生成话题洞察', selectedModel);
    }

    const hotMaterials = getTaskHotInsightMaterials(library);

    if (opts?.forceSkill === 'B') {
      executeTopicRecommendationSkill(note, { skipUserMsg: true });
      return;
    }

    if (opts?.forceSkill === 'A' || hotMaterials.length > 0) {
      addMsg(
        'ai',
        '已检测到您在「热点洞察」分类下上传了素材，我将优先基于这些材料，并结合当前任务中的默认素材，为您生成话题洞察报告。',
        'DeepSeek-V3.1'
      );
      executeHotInsightReportSkill(note);
      return;
    }

    pendingTopicInsightNoteRef.current = note;
    addMsg(
      'ai',
      '检测到您尚未在「热点洞察」分类下上传素材。您可以上传热点洞察素材，以获得更完整的趋势分析；也可以直接基于当前任务已有素材生成话题推荐。',
      'DeepSeek-V3.1',
      [...TOPIC_INSIGHT_BRANCH_CHIPS]
    );
  };

  const runInsight = (userNote = '', opts?: { skipUserMsg?: boolean }) => {
    runTopicInsightAgent(userNote, opts);
  };

  const expandTopics = () => {
    const selected = topics.filter((_, i) => selectedTopics[i] !== false);
    if (selected.length === 0) {
      toast('请先勾选至少一个话题');
      return;
    }
    addMsg('user', '拓展话题', selectedModel);
    void runWithAi(
      '正在拓展话题',
      async () => {
      const result = await api.generateInsight(library, '基于已选话题拓展更多方向', selected);
      notifyMockIfNeeded(result);
      const existingTitles = new Set(topics.map((t) => t.title.trim()));
      const newTopics = result.topics
        .filter((t) => t.title?.trim() && !existingTitles.has(t.title.trim()))
        .slice(0, 3);
      if (newTopics.length === 0) {
        toast('未生成新的不重复话题，请调整已选话题后重试');
        return;
      }
      setTopics((prev) => [...prev, ...newTopics]);
      setSelectedTopics((prev) => [...prev, ...newTopics.map(() => true)]);
      if (result.summary) {
        setInsightSummary((prev) => (prev ? `${prev} ${result.summary}` : result.summary));
      }
      addMsg(
        'ai',
        `已基于所选话题拓展 ${newTopics.length} 个新话题，已与原有话题一起在右侧列表展示。`,
        'DeepSeek-V3.1｜话题拓展',
        ['生成文案']
      );
    },
      () => expandTopics()
    );
  };

  const runCopy = (userNote = '', opts?: { skipUserMsg?: boolean; copiesPerTopic?: number }) => {
    const count = Math.min(Math.max(opts?.copiesPerTopic ?? copyCountPerTopic, 1), 5);
    const selected = topics.filter((_, i) => selectedTopics[i] !== false);
    if (topics.length > 0 && selected.length === 0) {
      toast('请先勾选至少一个话题');
      return;
    }
    const topicInput =
      selected.length > 0
        ? selected
        : topics.length > 0
          ? topics
          : [{ title: userNote || '基于素材与对话内容', reason: '', source: '用户描述' }];
    if (!opts?.skipUserMsg) {
      addMsg(
        'user',
        selected.length > 0
          ? `为 ${selected.length} 个话题各生成 ${count} 篇文案`
          : userNote || '生成文案',
        selectedModel
      );
    }
    void runWithAi(
      '正在生成文案',
      async () => {
      const result = await api.generateCopy(library, topicInput, userNote, count);
      notifyMockIfNeeded(result);
      const normalized = ensureCopyCount(result.copies, topicInput, count);
      const selectedTitles = new Set(topicInput.map((t) => t.title.trim()));
      setCopies((prev) => {
        const kept = prev.filter((c) => !c.topicTitle || !selectedTitles.has(c.topicTitle));
        const merged = [...kept, ...normalized];
        setSelectedCopies((prevSel) => {
          const keptFlags = prev
            .map((c, i) => ({ c, sel: prevSel[i] ?? false }))
            .filter(({ c }) => !c.topicTitle || !selectedTitles.has(c.topicTitle))
            .map(({ sel }) => sel);
          return [...keptFlags, ...normalized.map(() => true)];
        });
        return merged;
      });
      setState((prev) => ({ ...prev, copy: true }));
      addTab('copy');
      const topicCount = new Set(normalized.map((c) => c.topicTitle)).size;
      addMsg(
        'ai',
        `已为 ${topicCount} 个话题各生成 ${count} 篇文案（共 ${normalized.length} 篇），右侧按话题分类展示。`,
        'DeepSeek-V3.1｜文案生成',
        ['生成图片', '生成PPT大纲', '直接生成视频', '进入团队修改']
      );
    },
      () => runCopy(userNote, { skipUserMsg: true, copiesPerTopic: count })
    );
  };

  const runTeam = (opts?: {
    skipUserMsg?: boolean;
    contentType?: TeamContentType;
    feedback?: string;
  }) => {
    const type = opts?.contentType || teamReviewTarget || 'copy';
    const payload = buildTeamPayload(type);
    if (!payload) {
      toast(`请先生成${TEAM_CONTENT_LABELS[type]}后再提交团队意见收集`);
      return;
    }
    if (!opts?.skipUserMsg) {
      addMsg('user', `提交${TEAM_CONTENT_LABELS[type]}团队意见收集`, selectedModel);
    }
    setTeamModificationInProgress(true);
    void runWithAi(
      `正在整合${TEAM_CONTENT_LABELS[type]}团队修改`,
      async () => {
      try {
        const result = await api.generateTeam(payload.body, {
          feedback: opts?.feedback,
          contentType: type,
          contentTitle: payload.title,
        });
        notifyMockIfNeeded(result);
        const normalized: TeamResult = {
          contentType: result.contentType || type,
          contentTitle: result.contentTitle || payload.title,
          before: result.before,
          after: result.after,
          changes: result.changes || [],
          summary: result.summary,
        };
        setTeamResult(normalized);
        setState((prev) => ({ ...prev, team: true, active: 'team' }));
        addTab('team');
        addMsg(
          'ai',
          `已整合「${normalized.contentTitle}」团队反馈：${normalized.summary}。右侧可查看修改前后差异。`,
          'DeepSeek-V3.1｜团队修改',
          ['生成图片', '生成PPT', '生成视频', '提交当前版本到Veeva Vault']
        );
      } finally {
        setTeamModificationInProgress(false);
      }
    },
      () =>
        runTeam({
          skipUserMsg: true,
          contentType: type,
          feedback: opts?.feedback,
        })
    );
  };

  const executeVisualGeneration = (
    userNote: string,
    templateIds: string[],
    imagesPerCopy = 1
  ) => {
    setVisualWizard(null);
    setImageTemplateModal(null);
    const { brief } = buildContentBrief(userNote);
    const templates = getImageTemplatesByIds(templateIds);
    const copyTargets = getSelectedCopyTargets();
    const useCopyMode = copies.length > 0 && copyTargets.length > 0;
    const perCopy = Math.min(Math.max(imagesPerCopy, 1), 5);

    const genLabel = useCopyMode
      ? `正在为 ${copyTargets.length} 篇文案各生成 ${perCopy} 张配图`
      : templates.length > 1
        ? `正在按 ${templates.length} 个模板生成配图`
        : templates.length === 1
          ? `正在按「${templates[0].name}」模板生成配图`
          : '正在生成图片方案';

    void runWithAi(genLabel, async () => {
      const newImages: string[] = [];
      const newMeta: GeneratedImageMeta[] = [];
      const titles: string[] = [];

      const generateOne = async (
        copyBody: string,
        note: string,
        templateId: string | null,
        meta: GeneratedImageMeta
      ) => {
        const result = await api.generatePoster(copyBody, note, templateId);
        notifyMockIfNeeded(result);
        const preview = templateId ? getImageTemplate(templateId)?.previewImg : undefined;
        newImages.push(preview || result.dataUrl);
        newMeta.push(meta);
        titles.push(result.title);
      };

      if (useCopyMode) {
        for (const { copy, copyIndex } of copyTargets) {
          for (let imgIdx = 0; imgIdx < perCopy; imgIdx++) {
            const tpl = templates.length > 0 ? templates[imgIdx % templates.length] : null;
            const note = [
              userNote,
              `【文案】${copy.title}`,
              `【配图 ${imgIdx + 1}/${perCopy}】`,
              tpl ? `【模板】${tpl.name}：${tpl.styleHint}` : '',
            ]
              .filter(Boolean)
              .join('\n');
            await generateOne(
              copy.body,
              note,
              tpl?.id ?? null,
              { copyTitle: copy.title, copyIndex, imageIndex: imgIdx }
            );
          }
        }
      } else if (templates.length === 0) {
        await generateOne(brief, userNote, null, {
          copyTitle: '综合内容',
          copyIndex: -1,
          imageIndex: 0,
        });
      } else {
        for (let i = 0; i < templates.length; i++) {
          const tpl = templates[i];
          await generateOne(
            brief,
            `${userNote}\n【模板】${tpl.name}：${tpl.styleHint}`,
            tpl.id,
            { copyTitle: '综合内容', copyIndex: -1, imageIndex: i }
          );
        }
      }

      const regenCopyIndices = new Set(copyTargets.map((t) => t.copyIndex));
      const keptImages: string[] = [];
      const keptMeta: GeneratedImageMeta[] = [];
      const keptSelected: boolean[] = [];
      generatedImages.forEach((img, i) => {
        const m = generatedImageMeta[i];
        if (!useCopyMode || !m || !regenCopyIndices.has(m.copyIndex)) {
          keptImages.push(img);
          keptMeta.push(
            m ?? { copyTitle: '综合内容', copyIndex: -1, imageIndex: i }
          );
          keptSelected.push(selectedImages[i] ?? false);
        }
      });

      const mergedImages =
        newImages.length > 0 ? [...keptImages, ...newImages] : keptImages.length ? keptImages : [posterData];
      const mergedMeta =
        newImages.length > 0
          ? [...keptMeta, ...newMeta]
          : keptMeta.length
            ? keptMeta
            : [{ copyTitle: '综合内容', copyIndex: -1, imageIndex: 0 }];
      const mergedSelected =
        newImages.length > 0
          ? [...keptSelected, ...newImages.map(() => true)]
          : mergedImages.map((_, i) => i === 0);

      setGeneratedImages(mergedImages);
      setGeneratedImageMeta(mergedMeta);
      setImageReviewOrigins([]);
      setImageReviewStatuses([]);
      setSelectedImages(mergedSelected);
      setState((prev) => ({ ...prev, visual: true, active: 'visual' }));
      addTab('visual');

      const summary = useCopyMode
        ? `已为 ${copyTargets.length} 篇文案各生成 ${perCopy} 张配图（共 ${newImages.length} 张），右侧按文案分类展示。`
        : templates.length > 1
          ? `已按 ${templates.length} 个模板生成 ${newImages.length || mergedImages.length} 张配图（${templates.map((t) => t.name).join('、')}）。请在右侧查看。`
          : templates.length === 1
            ? `已按「${templates[0].name}」模板生成配图「${titles[0] || copyTargets[0]?.copy.title}」。请在右侧查看，可勾选后提交团队意见收集。`
            : `已生成 AI 海报「${titles[0] || '配图'}」。右侧可勾选图片提交团队意见收集，或继续生成视频、PPT。`;

      addMsg('ai', summary, 'DeepSeek-V3.1｜图片生成', [
        '进入团队修改',
        '生成视频',
        '生成PPT',
        '提交当前版本到Veeva Vault',
      ]);
    }, () => executeVisualGeneration(userNote, templateIds, imagesPerCopy));
  };

  const openImageTemplatePicker = (
    pendingNote: string,
    templateHint = '',
    imagesPerCopy = 1
  ) => {
    setVisualWizard(null);
    setImageTemplateModal({ pendingNote, templateHint, imagesPerCopy });
    addMsg(
      'ai',
      '请在弹窗中浏览模板缩略图，可<strong>多选</strong>模板；右侧可查看版式与风格详情。',
      'DeepSeek-V3.1'
    );
  };

  const isVisualTemplateYes = (text: string) =>
    /^(是|要|需要|好|可以|选用|选择模板|是[，,])/.test(text.trim()) ||
    text.includes('选择模板') ||
    text.includes('选用模板') ||
    (text.includes('是') && text.includes('模板'));

  const isVisualTemplateNo = (text: string) =>
    /^(否|不|不要|不需要|不用|直接)/.test(text.trim()) ||
    text.includes('直接生成') ||
    text.includes('不用模板') ||
    text.includes('否，');

  const handleVisualWizardReply = (text: string): boolean => {
    if (!visualWizard?.active) return false;
    const wizard = visualWizard;

    if (wizard.step === 'count') {
      const n = parseImagesPerCopy(text);
      if (n) {
        setVisualWizard({ ...wizard, step: 'ask', imagesPerCopy: n });
        addMsg(
          'ai',
          `好的，将为每个选中文案各生成 <strong>${n}</strong> 张配图。是否选用内置模板？`,
          'DeepSeek-V3.1',
          ['是，选择模板', '否，直接生成']
        );
        return true;
      }
      const guide = guideImagesPerCopy(getSelectedCopyTargets().length);
      addMsg('ai', guide.html, 'DeepSeek-V3.1', guide.chips);
      return true;
    }

    if (wizard.step === 'ask') {
      const count = wizard.imagesPerCopy ?? 1;
      if (isVisualTemplateYes(text)) {
        openImageTemplatePicker(wizard.pendingNote, wizard.templateHint, count);
        return true;
      }
      if (isVisualTemplateNo(text)) {
        executeVisualGeneration(wizard.pendingNote, [], count);
        return true;
      }
      addMsg(
        'ai',
        '请先选择是否使用内置模板：<strong>是，选择模板</strong> 或 <strong>否，直接生成</strong>。',
        'DeepSeek-V3.1',
        ['是，选择模板', '否，直接生成']
      );
      return true;
    }

    return true;
  };

  const startVisualFlow = (
    userNote = '',
    opts?: { skipUserMsg?: boolean; templateHint?: string; imagesPerCopy?: number }
  ) => {
    if (!opts?.skipUserMsg) addMsg('user', userNote || '生成图片', selectedModel);

    if (visualWizardRef.current?.active) {
      handleVisualWizardReply(userNote);
      return;
    }

    const copyTargets = getSelectedCopyTargets();
    const hasCopies = copies.length > 0;

    if (hasCopies && copyTargets.length === 0) {
      toast('请先在「文案」标签勾选要配图的文案');
      const guide = guideImagesPerCopy(0);
      addMsg('ai', guide.html, 'DeepSeek-V3.1', guide.chips);
      return;
    }

    const parsedCount = opts?.imagesPerCopy ?? parseImagesPerCopy(userNote);
    if (hasCopies && !parsedCount) {
      setVisualWizard({
        active: true,
        step: 'count',
        pendingNote: userNote,
        templateHint:
          opts?.templateHint ||
          (entryContext?.intent === 'visual-template' ? entryContext.templateTitle : ''),
      });
      const guide = guideImagesPerCopy(copyTargets.length);
      addMsg('ai', guide.html, 'DeepSeek-V3.1', guide.chips);
      return;
    }

    const imagesPerCopy = parsedCount ?? 1;
    const context = getRecentUserContext(userNote);
    const analysis = analyzeBrief(context);
    const { sufficient } = buildContentBrief(userNote);

    if (isVisualTemplateYes(userNote) || analysis.wantsTemplate) {
      openImageTemplatePicker(
        userNote,
        opts?.templateHint ||
          (entryContext?.intent === 'visual-template' ? entryContext.templateTitle : ''),
        imagesPerCopy
      );
      return;
    }

    if (isVisualTemplateNo(userNote) || analysis.skipsTemplate) {
      executeVisualGeneration(userNote, [], imagesPerCopy);
      return;
    }

    if (!hasCopies && !sufficient && !analysis.isSubstantial) {
      guideForMoreInfo('生成配图/海报', userNote);
      return;
    }

    executeVisualGeneration(userNote, [], imagesPerCopy);
  };

  const executeVideoDirect = (userNote = '', opts?: { skipUserMsg?: boolean }) => {
    if (!opts?.skipUserMsg) addMsg('user', userNote || '直接生成视频', selectedModel);
    const { brief, sufficient } = buildContentBrief(userNote);
    if (!sufficient) {
      guideForMoreInfo('生成视频', userNote);
      return;
    }
    void runWithAi(
      '正在生成视频',
      async () => {
      const script = await api.generateVideo(brief, userNote);
      notifyMockIfNeeded(script);
      setVideoResult(script);
      setVideoVersions([]);
      setSelectedVideoVersionId(null);

      const res = await api.generateVideoRender(script);
      notifyMockIfNeeded(res);
      const versions = enrichVideoVersions(res.versions || [], script);
      setVideoVersions(versions);
      const first = versions[0];
      if (first) setSelectedVideoVersionId(first.id);
      setState((prev) => ({ ...prev, videoRender: true, active: 'video-render' }));
      addTab('video-render');
      addMsg(
        'ai',
        `已生成 ${versions.length} 套视频方案（演示占位成片）。请在右侧「视频生成」中预览并提交 Veeva 审批。`,
        'DeepSeek-V3.1｜视频合成',
        ['提交当前版本到Veeva Vault', '重新生成视频']
      );
    },
      () => executeVideoDirect(userNote, { skipUserMsg: true })
    );
  };

  const startVideoFlow = (userNote = '', opts?: { skipUserMsg?: boolean }) => {
    executeVideoDirect(userNote, opts);
  };

  const enrichVideoVersions = (versions: VideoRenderVersion[], script: VideoResult) =>
    versions.map((v) => ({
      ...v,
      script,
      posterDataUrl: v.posterDataUrl || buildVideoPosterDataUrl(script.title, v.styleTag),
    }));

  const confirmVideoRender = () => {
    if (!videoResult) {
      toast('请先在对话中生成视频');
      return;
    }
    void runWithAi(
      '正在合成视频',
      async () => {
      const res = await api.generateVideoRender(videoResult);
      notifyMockIfNeeded(res);
      const versions = enrichVideoVersions(res.versions || [], videoResult);
      setVideoVersions(versions);
      const first = versions[0];
      if (first) setSelectedVideoVersionId(first.id);
      setState((prev) => ({ ...prev, videoRender: true, active: 'video-render' }));
      addTab('video-render');
      addMsg(
        'ai',
        `已重新生成 ${versions.length} 套视频方案（演示占位成片）。请在右侧「视频生成」中预览并提交 Veeva 审批。`,
        'DeepSeek-V3.1｜视频合成',
        ['提交当前版本到Veeva Vault']
      );
    },
      () => confirmVideoRender()
    );
  };

  const selectVideoVersion = (version: VideoRenderVersion) => {
    setSelectedVideoVersionId(version.id);
    toast(`已选用「${version.name}」`);
  };

  useEffect(() => {
    setSelectedVideoIds((prev) => {
      const valid = new Set(videoVersions.map((v) => v.id));
      const kept = prev.filter((id) => valid.has(id));
      return kept.length ? kept : videoVersions.map((v) => v.id);
    });
  }, [videoVersions]);

  const formatVideoScriptDraft = (script: VideoResult | null): string => {
    if (!script) return '';
    const lines = [`标题：${script.title}`, `封面建议：${script.coverSuggestion || ''}`, ''];
    script.segments.forEach((segment, index) => {
      lines.push(
        `#${index + 1}`,
        `时间：${segment.time}`,
        `画面：${segment.scene}`,
        `旁白：${segment.narration}`,
        `合规：${segment.compliance || ''}`,
        ''
      );
    });
    return lines.join('\n');
  };

  const parseVideoScriptDraft = (draft: string, fallback: VideoResult): VideoResult => {
    const title = draft.match(/^标题：(.+)$/m)?.[1]?.trim() || fallback.title;
    const coverSuggestion = draft.match(/^封面建议：(.*)$/m)?.[1]?.trim() || fallback.coverSuggestion;
    const blocks = draft
      .split(/\n(?=#\d+)/)
      .map((block) => block.trim())
      .filter((block) => /^#\d+/m.test(block));
    const segments = blocks
      .map((block, index) => ({
        time: block.match(/^时间：(.+)$/m)?.[1]?.trim() || fallback.segments[index]?.time || `0:0${index}-0:0${index + 1}`,
        scene: block.match(/^画面：([\s\S]*?)(?:\n旁白：|\n合规：|$)/)?.[1]?.trim() || fallback.segments[index]?.scene || '画面',
        narration:
          block.match(/^旁白：([\s\S]*?)(?:\n合规：|$)/m)?.[1]?.trim() ||
          fallback.segments[index]?.narration ||
          '',
        compliance: block.match(/^合规：(.*)$/m)?.[1]?.trim() || fallback.segments[index]?.compliance,
      }))
      .filter((segment) => segment.scene || segment.narration);
    return {
      title,
      coverSuggestion,
      segments: segments.length ? segments : fallback.segments,
    };
  };

  const openVideoScriptEditor = (videoId?: string) => {
    const targetVersion = videoId ? videoVersions.find((v) => v.id === videoId) : null;
    const script = targetVersion?.script || videoResult;
    if (!script) {
      toast('暂无视频脚本可编辑');
      return;
    }
    setVideoScriptEditTargetId(videoId || null);
    setVideoScriptDraft(formatVideoScriptDraft(script));
    setShowVideoScriptEditModal(true);
  };

  const saveVideoScriptAndRegenerate = () => {
    const targetId = videoScriptEditTargetId;
    const baseScript = targetId ? videoVersions.find((v) => v.id === targetId)?.script || videoResult : videoResult;
    if (!baseScript) {
      toast('暂无视频脚本可保存');
      return;
    }
    const edited = parseVideoScriptDraft(videoScriptDraft, baseScript);
    setShowVideoScriptEditModal(false);
    setVideoScriptEditTargetId(null);
    void runWithAi(
      '正在根据修改后的脚本重新生成视频',
      async () => {
        setVideoResult(edited);
        if (targetId) {
          const current = videoVersions.find((v) => v.id === targetId);
          const fallback = getPatientEducationVideoVersion();
          const nextVersion: VideoRenderVersion = {
            ...(current || fallback),
            id: targetId,
            name: current?.name || fallback.name,
            description: `已根据修改后脚本重新生成：${edited.title}`,
            posterDataUrl: current?.posterDataUrl || fallback.posterDataUrl,
            videoUrl: current?.videoUrl || fallback.videoUrl,
            script: edited,
            isDemo: current?.isDemo ?? fallback.isDemo,
          };
          setVideoVersions((prev) => prev.map((v) => (v.id === targetId ? nextVersion : v)));
          setSelectedVideoVersionId(targetId);
          setState((prev) => ({ ...prev, videoRender: true, active: 'video-render' }));
          addTab('video-render');
          addMsg('ai', '已根据修改后的视频脚本重新生成该视频，并覆盖原有结果。', 'GPT-5.5', [
            '提交当前版本到Veeva Vault',
            '重新生成视频',
          ]);
          return;
        }
        const res = await api.generateVideoRender(edited);
        notifyMockIfNeeded(res);
        const versions = enrichVideoVersions(res.versions || [], edited);
        setVideoVersions(versions);
        setSelectedVideoIds(versions.map((v) => v.id));
        const first = versions[0];
        setSelectedVideoVersionId(first?.id || null);
        setState((prev) => ({ ...prev, videoRender: true, active: 'video-render' }));
        addTab('video-render');
        addMsg('ai', '已根据修改后的视频脚本重新生成视频，并覆盖原有视频结果。', 'GPT-5.5', [
          '提交当前版本到Veeva Vault',
          '重新生成视频',
        ]);
      },
      () => saveVideoScriptAndRegenerate()
    );
  };

  const regenerateSingleVideoVersion = (videoId: string) => {
    const current = videoVersions.find((v) => v.id === videoId);
    const script = current?.script || videoResult;
    if (!script) {
      toast('暂无视频脚本可用于重新生成');
      return;
    }
    void runWithAi(
      '正在重新生成视频',
      async () => {
        const res = await api.generateVideoRender(script);
        notifyMockIfNeeded(res);
        const [generated] = enrichVideoVersions(res.versions || [], script);
        if (!generated && !current) {
          toast('未生成新的视频结果');
          return;
        }
        const nextVersion: VideoRenderVersion = {
          ...(generated || current!),
          id: videoId,
          name: current?.name || generated?.name || '重新生成视频',
          description: generated?.description || current?.description || '已重新生成的视频',
        };
        setVideoVersions((prev) => prev.map((v) => (v.id === videoId ? nextVersion : v)));
        setSelectedVideoVersionId(videoId);
        addMsg('ai', `已重新生成「${nextVersion.name}」，并覆盖该视频结果。`, 'GPT-5.5', [
          '提交当前版本到Veeva Vault',
        ]);
      },
      () => regenerateSingleVideoVersion(videoId)
    );
  };

  const toggleVideoSelection = (id: string, checked: boolean) => {
    setSelectedVideoIds((prev) => {
      if (checked) return prev.includes(id) ? prev : [...prev, id];
      return prev.filter((x) => x !== id);
    });
  };

  const reorderVideoVersion = (dragId: string, targetId: string) => {
    if (dragId === targetId) return;
    setVideoVersions((prev) => {
      const from = prev.findIndex((v) => v.id === dragId);
      const to = prev.findIndex((v) => v.id === targetId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const exportMergedVideos = () => {
    const selected = videoVersions.filter((v) => selectedVideoIds.includes(v.id));
    if (!selected.length) {
      toast('请先勾选要合并导出的视频');
      return;
    }
    const content = [
      '合并导出视频清单',
      `生成时间：${new Date().toLocaleString('zh-CN')}`,
      '',
      ...selected.map((v, index) =>
        [
          `${index + 1}. ${v.name}`,
          `   风格：${v.styleTag}`,
          `   时长：${v.duration}`,
          `   描述：${v.description}`,
          `   视频地址：${v.videoUrl || '演示占位/预览图'}`,
        ].join('\n')
      ),
    ].join('\n');
    const blob = new Blob(['\ufeff', content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'merged-video-export-list.txt';
    a.click();
    URL.revokeObjectURL(url);
    toast(`已导出 ${selected.length} 个视频的合并清单`);
  };

  const finishPptWizardAndAskPath = (
    wizard: NonNullable<typeof pptWizard>,
    scenario: string
  ) => {
    const audience = wizard.audience;
    if (!audience) {
      toast('请先确认目标受众');
      return;
    }
    const finalScenario = scenario || wizard.scenario || '疾病教育';
    setPptWizard({
      active: true,
      step: 'path',
      audience,
      scenario: finalScenario,
      pendingNote: wizard.pendingNote,
    });
    const guide = guidePptPath();
    addMsg(
      'ai',
      `已记录受众 <strong>${audience}</strong>、场景 <strong>${finalScenario}</strong>。${guide.html}`,
      'DeepSeek-V3.1',
      guide.chips
    );
  };

  const handlePptWizardReply = (text: string, extraAudienceHint = ''): boolean => {
    if (!pptWizard?.active) return false;

    const fullContext = [pptWizard.pendingNote, text, extraAudienceHint].filter(Boolean).join('\n');
    const step = pptWizard.step || 'audience';

    if (step === 'path') {
      if (isPptOutlinePath(text)) {
        setPptWizard(null);
        void generatePptOutlineAndOpen(
          pptWizard.pendingNote,
          pptWizard.audience,
          pptWizard.scenario
        );
        return true;
      }
      if (isPptDirectPath(text)) {
        setPptWizard(null);
        void generatePptDirectly(pptWizard.pendingNote, pptWizard.audience, pptWizard.scenario);
        return true;
      }
      const guide = guidePptPath();
      addMsg('ai', guide.html, 'DeepSeek-V3.1', guide.chips);
      return true;
    }

    const audience =
      parseAudience(fullContext) ||
      (step === 'audience' && text.trim().length <= 24 ? text.trim() : '');
    const scenario =
      parseScenarioExplicit(fullContext) ||
      (step === 'scenario' && text.trim().length >= 2 && !parseAudience(text) ? text.trim() : '');

    if (audience && scenario) {
      finishPptWizardAndAskPath({ ...pptWizard, audience, scenario }, scenario);
      return true;
    }

    if (step === 'audience') {
      if (isPptOutlinePath(text) || isPptDirectPath(text)) {
        setPptWizard(null);
        const aud = audience || pptWizard.audience || '公众';
        const scen =
          scenario ||
          pptWizard.scenario ||
          parseScenarioExplicit(pptWizard.pendingNote) ||
          '疾病教育';
        if (isPptDirectPath(text)) {
          void generatePptDirectly(pptWizard.pendingNote, aud, scen);
        } else {
          void generatePptOutlineAndOpen(pptWizard.pendingNote, aud, scen);
        }
        return true;
      }
      if (combinedIncludesGenerateOutline(text)) {
        const aud = audience || parseAudience(fullContext) || pptWizard.audience;
        const scen =
          scenario ||
          parseScenarioExplicit(fullContext) ||
          pptWizard.scenario ||
          parseScenarioExplicit(pptWizard.pendingNote);
        if (aud && scen) {
          setPptWizard(null);
          void generatePptOutlineAndOpen(pptWizard.pendingNote, aud, scen);
          return true;
        }
        toast('还差一项信息：请补充目标受众或使用场景');
        return true;
      }
      if (!audience) {
        const guide = guideMissingFields('生成 PPT', ['audience']);
        addMsg('ai', guide.html, 'DeepSeek-V3.1', guide.chips);
        return true;
      }
      if (pptWizard.scenario || parseScenarioExplicit(pptWizard.pendingNote)) {
        finishPptWizardAndAskPath(
          { ...pptWizard, audience, scenario: pptWizard.scenario || parseScenarioExplicit(pptWizard.pendingNote) || '' },
          pptWizard.scenario || parseScenarioExplicit(pptWizard.pendingNote) || '疾病教育'
        );
        return true;
      }
      setPptWizard({
        ...pptWizard,
        audience,
        scenario: pptWizard.scenario || parseScenarioExplicit(fullContext) || '',
        step: 'scenario',
      });
      const guide = guideMissingFields('生成 PPT', ['scenario']);
      addMsg('ai', `已记录受众 <strong>${audience}</strong>。${guide.html}`, 'DeepSeek-V3.1', guide.chips);
      return true;
    }

    if (step === 'scenario') {
      if (!scenario) {
        const guide = guideMissingFields('生成 PPT', ['scenario']);
        addMsg('ai', guide.html, 'DeepSeek-V3.1', guide.chips);
        return true;
      }
      finishPptWizardAndAskPath({ ...pptWizard, audience: audience || pptWizard.audience }, scenario);
      return true;
    }

    return true;
  };

  function combinedIncludesGenerateOutline(t: string) {
    return t.includes('生成大纲');
  }

  const replaceRegeneratedOutline = (outline: PptOutline, previous?: PptOutline) => {
    const next = previous ? regenerateWithPageSources(previous, outline) : outline;
    if (previous && next === previous) {
      toast('新脚本无法对应部分含引用的页面，已保留当前脚本。可以在该页菜单中重新生成本页。');
      return false;
    }
    setPptOutline(next);
    return true;
  };

  const commitPptOutline = (outline: PptOutline, previous?: PptOutline) => {
    const attached = attachStorylinePointsToOutline(outline, storylineContent);
    return replaceRegeneratedOutline(resolveOutlineCitations(attached, library), previous);
  };

  const generatePptDirectly = async (
    userNote: string,
    audience: string,
    scenario: string
  ) => {
    const { brief } = buildContentBrief(userNote);
    void runWithAi(
      '正在直接生成 PPT',
      async () => {
      const raw = await api.generatePptOutline({
        materials: outlineReferenceMaterials(library, entryContext?.source),
        brief,
        audience,
        scenario,
        userNote,
      });
      notifyMockIfNeeded(raw);
      const deckLang = generationLangsRef.current.ppt;
      const outline = outlineForGeneration(
        resolveOutlineCitations(normalizeOutline(raw, audience, scenario), library),
        deckLang
      );
      setPptOutline(outline);

      const designs = await api.generatePptDesigns(outline, audience, scenario, null);
      notifyMockIfNeeded(designs);
      const { versions } = designs;
      const notedVersions = versions.map((version) => ({
        ...version,
        slides: slidesWithNotesLang(
          deckLang === 'en' ? buildDeckSlides(outline, 'en') : ensureSlideSpeakerNotes(version.slides),
          notesLangRef.current ?? deckLang
        ),
      }));
      markPptGenerated(deckLang);
      setPptVersions(notedVersions);
      seedPptVersionMocks();
      const first = notedVersions[0];
      if (first) {
        setSelectedPptVersionId(first.id);
        setPptResult({ title: outline.title, slides: first.slides });
      }
      setState((prev) => ({ ...prev, pptDesign: true }));
      addTab('ppt-design');
      const doneGuide = guidePptDirectDone(versions.length, first?.slides?.length ?? 0);
      const doneChips = entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT'
        ? doneGuide.chips.filter((chip) => !/veeva/i.test(chip))
        : doneGuide.chips;
      addMsg('ai', doneGuide.html, 'DeepSeek-V3.1｜PPT 设计', doneChips);
    },
      () => void generatePptDirectly(userNote, audience, scenario)
    );
  };

  const generatePptOutlineAndOpen = async (
    userNote: string,
    audience: string,
    scenario: string,
    previous?: PptOutline
  ) => {
    const outlineLang = generationLangsRef.current.outline;
    if (outlineLang === 'en') {
      const outline = resolveOutlineCitations(WORKSPACE_MOCK_PPT_OUTLINE_EN, library);
      if (!commitPptOutline(outline, previous)) return;
      inheritGenerationLang('outline', 'en');
      setState((prev) => ({ ...prev, pptOutline: true, active: 'ppt-outline' }));
      addTab('ppt-outline');
      addMsg(
        'ai',
        `已为「${outline.title}」生成页面脚本，共 ${outlinePageCount(outline)} 页。`,
        'DeepSeek-V3.1｜PPT 大纲',
        ['查看大纲']
      );
      return;
    }
    const { brief } = buildContentBrief(userNote);
    void runWithAi(
      '正在生成页面脚本',
      async () => {
      const raw = await api.generatePptOutline({
        materials: outlineReferenceMaterials(library, entryContext?.source),
        brief,
        audience,
        scenario,
        userNote,
      });
      notifyMockIfNeeded(raw);
      const outline = outlineForGeneration(normalizeOutline(raw, audience, scenario), outlineLang);
      if (!commitPptOutline(outline, previous)) return;
      inheritGenerationLang('outline', outlineLang);
      setState((prev) => ({ ...prev, pptOutline: true, active: 'ppt-outline' }));
      addTab('ppt-outline');
      addMsg(
        'ai',
        `已为「${outline.title}」生成页面脚本，共 ${outlinePageCount(outline)} 页。`,
        'DeepSeek-V3.1｜PPT 大纲',
        ['查看大纲']
      );
    },
      () => void generatePptOutlineAndOpen(userNote, audience, scenario, previous)
    );
  };

  const startPptFlow = (
    userNote = '',
    opts?: { skipUserMsg?: boolean; path?: 'outline' | 'direct' }
  ) => {
    if (isGenerating) {
      toast('请等待当前 AI 生成完成');
      return;
    }
    if (!opts?.skipUserMsg) addMsg('user', userNote || '生成PPT', selectedModel);

    const compactNote = (userNote || '').replace(/\s+/g, '');
    if (
      !opts?.path &&
      pptOutline &&
      (compactNote === '生成PPT' || compactNote.toLowerCase() === '生成ppt')
    ) {
      setPptWizard(null);
      confirmPptDesigns('no-template');
      return;
    }

    const fullContext = getRecentUserContext(userNote);
    const audience =
      parseAudience(fullContext) || parseAudience(userNote) || '公众';
    const scenario =
      parseScenarioExplicit(fullContext) ||
      parseScenarioExplicit(userNote) ||
      parseScenario(fullContext) ||
      '疾病教育';
    const note = userNote || fullContext;

    // 快捷按钮「生成PPT大纲 / 直接生成PPT」须绕过向导，否则会卡在 audience 步骤反复提示
    if (opts?.path === 'outline') {
      setPptWizard(null);
      void generatePptOutlineAndOpen(note, audience, scenario);
      return;
    }
    if (opts?.path === 'direct') {
      setPptWizard(null);
      void generatePptDirectly(note, audience, scenario);
      return;
    }

    if (pptWizardRef.current?.active) {
      handlePptWizardReply(userNote, '');
      return;
    }

    const parsedAudience = parseAudience(fullContext);
    const parsedScenario = parseScenarioExplicit(fullContext) || parseScenario(fullContext);

    const runWithPath = (aud: string, scen: string, note: string) => {
      if (opts?.path === 'outline' || isPptOutlinePath(note)) {
        void generatePptOutlineAndOpen(note, aud, scen);
        return;
      }
      if (opts?.path === 'direct' || isPptDirectPath(note)) {
        void generatePptDirectly(note, aud, scen);
        return;
      }
      setPptWizard({
        active: true,
        step: 'path',
        audience: aud,
        scenario: scen,
        pendingNote: note,
      });
      const guide = guidePptPath();
      addMsg('ai', guide.html, 'DeepSeek-V3.1', guide.chips);
    };

    if (parsedAudience && parsedScenario) {
      runWithPath(parsedAudience, parsedScenario, note);
      return;
    }

    const missing = getMissingForPpt(fullContext);
    if (missing.length === 0) {
      runWithPath(parsedAudience || '公众', parsedScenario || '疾病教育', note);
      return;
    }

    setPptWizard({
      active: true,
      step: missing[0] === 'audience' ? 'audience' : 'scenario',
      audience: audience || '',
      scenario: scenario || '',
      pendingNote: userNote || fullContext,
    });

    const guide = guideMissingFields('生成 PPT', missing);
    addMsg('ai', guide.html, 'DeepSeek-V3.1', guide.chips);
  };

  const regeneratePptOutline = () => {
    if (!pptOutline) return;
    if (contentBrief && entryContext?.source === 'promo' && pptOutline.chapters.some((chapter) => chapter.id.startsWith('proposal-'))) {
      const regenerated = outlineForGeneration(
        outlineFromProposal(contentBrief, selectedProduct, storylineContent, library),
        generationLangsRef.current.outline
      );
      if (!replaceRegeneratedOutline(regenerated, pptOutline)) return;
      toast('已按当前任务提案和故事线重新生成页面脚本');
      return;
    }
    if (currentSessionId === STORYLINE_DEMO_SESSION_ID || (entryContext?.source === 'promo' && isOriginalSampleOutline(pptOutline))) {
      const outlineLang = generationLangsRef.current.outline;
      const sample = withPromoPageComplianceSamples(
        outlineForGeneration(pptOutlineForLang(outlineLang), outlineLang),
        outlineLang
      );
      if (commitPptOutline(sample, pptOutline)) toast('已按当前故事线重新生成页面脚本');
      return;
    }
    void generatePptOutlineAndOpen(
      pptWizard?.pendingNote || '',
      pptOutline.audience,
      pptOutline.scenario,
      pptOutline
    );
  };

  const outlineFromCopy = () => {
    const copy = getActiveCopyBody();
    if (!copy) {
      toast('暂无文案，请先生成文案或在对话中描述需求');
      return;
    }
    const audience = pptOutline?.audience || '公众';
    const scenario = pptOutline?.scenario || '疾病教育';
    void runWithAi(
      '正在根据文案生成大纲',
      async () => {
      const raw = await api.generatePptOutline({
        materials: outlineReferenceMaterials(library, entryContext?.source),
        brief: copy,
        audience,
        scenario,
        userNote: '根据已有文案结构化为PPT大纲',
      });
      notifyMockIfNeeded(raw);
      const outline = normalizeOutline(raw, audience, scenario);
      commitPptOutline(outline);
      setState((prev) => ({ ...prev, pptOutline: true, active: 'ppt-outline' }));
      addTab('ppt-outline');
      toast('已根据文案更新大纲');
    },
      () => outlineFromCopy()
    );
  };

  const seedPptVersionMocks = () => {
    setModificationTasks((prev) => [
      ...prev.filter((task) => !isPptDesignModificationTask(task)),
      ...createMockModificationTasks(),
    ]);
    setPptPageVersionEpoch((value) => value + 1);
  };

  const confirmPptDesigns = (mode?: 'template' | 'no-template', templateId?: string) => {
    if (isGenerating) {
      toast('请等待当前 AI 生成完成');
      return;
    }
    if (!pptOutline) {
      toast('请先确认页面脚本，再切换模板');
      setState((prev) => ({ ...prev, active: 'ppt-outline' }));
      return;
    }
    if (templateId) setSelectedPptTemplateId(templateId);
    const resolvedTemplateId = templateId ?? selectedPptTemplateId;
    const selectedTemplate = allPptTemplates.find(
      (template) => template.id === resolvedTemplateId
    );
    const blankSelected = isBlankPptTemplate(selectedTemplate);
    const effectiveMode =
      mode ?? (blankSelected ? 'no-template' : selectedTemplate ? 'template' : 'no-template');
    if (effectiveMode === 'template' && !selectedTemplate) {
      toast('请在「页面脚本」中选择模板');
      setState((prev) => ({ ...prev, active: 'ppt-outline' }));
      return;
    }
    const tpl = effectiveMode === 'template' && !blankSelected ? selectedTemplate : null;
    const deckLang = generationLangsRef.current.ppt;
    const applyVersions = (versions: PptDesignVersion[]) => {
      const stamped = versions.map((version) => ({
        ...version,
        slides: slidesWithNotesLang(
          stampSlidesWithOutlinePageIds(version.slides, pptOutline),
          notesLangRef.current ?? deckLang
        ),
      }));
      markPptGenerated(deckLang);
      setPptVersions(stamped);
      const first = stamped[0];
      if (first?.id.startsWith('task-ppt-')) {
        setModificationTasks((prev) => prev.filter((task) => !isPptDesignModificationTask(task)));
        setPptPageVersionEpoch((value) => value + 1);
      } else seedPptVersionMocks();
      if (first) {
        setSelectedPptVersionId(first.id);
        setPptResult({
          title: first.id === WORKSPACE_MOCK_PPT.id ? first.name : generatedDeckTitle(pptOutline, selectedProduct?.name),
          slides: first.slides,
        });
      }
      setPptOutlineGenSnapshot(
        captureOutlineGenSnapshot(pptOutline, resolvedTemplateId ?? selectedPptTemplateId)
      );
      setState((prev) => ({ ...prev, pptDesign: true, active: 'ppt-design' }));
      addTab('ppt-design');
      if (tpl) {
        addMsg(
          'ai',
          `已按「${tpl.name}」模板生成 PPT，共 ${first?.slides?.length ?? 0} 页。请在右侧「PPT生成」中预览与编辑。`,
          'DeepSeek-V3.1｜PPT 设计',
          isPromoSlideFlow() ? ['查看大纲'] : ['查看大纲', '提交当前版本到Veeva Vault']
        );
      } else {
        addMsg(
          'ai',
          `已按「空白模板」生成 PPT，共 ${first?.slides?.length ?? 0} 页。请在右侧「PPT生成」中预览与编辑。`,
          'DeepSeek-V3.1｜PPT 设计',
          isPromoSlideFlow() ? ['查看大纲'] : ['查看大纲', '提交当前版本到Veeva Vault']
        );
      }
    };
    if (tpl?.id === 'eylea-namd' || selectedPptVersionId?.startsWith('task-ppt-')) {
      applyVersions([
        {
          ...(isZhSampleOutline(pptOutline) && deckLang === 'zh'
            ? WORKSPACE_MOCK_PPT
            : designFromOutline(outlineForGeneration(pptOutline, deckLang), tpl?.accent)),
          slides: buildDeckSlides(pptOutline, deckLang, tpl?.accent),
        },
      ]);
      return;
    }
    void runWithAi(
      `正在按「${tpl?.name ?? '空白模板'}」生成 PPT`,
      async () => {
        const designs = await api.generatePptDesigns(
          pptOutline, pptOutline.audience, pptOutline.scenario, tpl?.generationTemplateId ?? tpl?.id ?? null
        );
        notifyMockIfNeeded(designs);
        const versions = (tpl ? designs.versions : designs.versions.slice(0, 1)).map((version) =>
          deckLang === 'en'
            ? { ...version, slides: buildDeckSlides(pptOutline, 'en', tpl?.accent) }
            : version
        );
        applyVersions(applyPptTemplateImages(versions.map((version) => ({
          ...version, slides: ensureSlideSpeakerNotes(version.slides),
        })), tpl ?? undefined));
      },
      () => confirmPptDesigns(effectiveMode, resolvedTemplateId ?? undefined)
    );
  };

  const confirmLongImageTemplateSwitch = (templateId: string) => {
    if (isGenerating) {
      toast('请等待当前 AI 生成完成');
      return;
    }
    if (!longImageOutline) {
      toast('请先生成并确认长图大纲，再切换模板');
      setState((prev) => ({ ...prev, active: 'long-image-outline' }));
      return;
    }
    applyLongImageProduct(templateId, { switched: true });
  };

  const selectPptVersion = (version: PptDesignVersion) => {
    const slides = ensureSlideSpeakerNotes(version.slides);
    setSelectedPptVersionId(version.id);
    setPptResult({ title: version.id === WORKSPACE_MOCK_PPT.id ? version.name :
      pptOutline ? generatedDeckTitle(pptOutline, selectedProduct?.name) : version.name, slides });
    setPptVersions((prev) =>
      prev.map((item) => (item.id === version.id ? { ...item, slides } : item))
    );
    toast(`已选用「${version.name}」`);
  };

  const isPromoSlideFlow = () =>
    entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT';

  const runSubmit = (opts?: { skipUserMsg?: boolean; navigation?: boolean }) => {
    if (isPromoSlideFlow()) return;
    const readyMessage = '演示提交包已准备，可核对后确认。';
    if (!opts?.skipUserMsg) addMsg('user', '提交Veeva Vault审批', selectedModel);
    setState((prev) => ({ ...prev, submit: true, veevaConfirmed: false, active: 'submit' }));
    addTab('submit');
    addMsg(
      'ai',
      readyMessage,
      'DeepSeek-V3.1',
      ['保存回CMS']
    );
  };

  const fillQuick = (text: string) => {
    if (text === '生成页面脚本') text = '生成PPT大纲';
    if (isGenerating) {
      toast('请等待当前 AI 生成完成');
      return;
    }
    const leavingStoryline =
      stateRef.current.active === 'storyline' &&
      (text === '生成PPT大纲' || text === '生成图文大纲' || text === '生成长图大纲');
    const isPptGenerateQuick =
      text === '生成PPT' ||
      text.toLowerCase() === '生成ppt' ||
      text === '全部重新生成PPT' ||
      text === '只生成修改页PPT';
    const leavingOutline = stateRef.current.active === 'ppt-outline' && isPptGenerateQuick;
    if ((leavingStoryline || leavingOutline) && !complianceNextPassRef.current) {
      const stage = leavingStoryline ? 'storyline' : 'outline';
      if (reviewRisksBeforeNext(stage)) {
        complianceNextActionRef.current = () => {
          complianceNextPassRef.current = true;
          fillQuick(text);
        };
        setComplianceNextOpen(true);
        return;
      }
    }
    if (requestUncategorizedConfirm(text, 'quick')) return;
    if (
      isPptGenerateQuick &&
      !skipPptEvidenceCheckRef.current &&
      pptOutline &&
      outlineHasInsufficientEvidence(pptOutline)
    ) {
      pendingPptGenerateCommandRef.current = text;
      setPptEvidenceConfirmOpen(true);
      return;
    }
    complianceNextPassRef.current = false;
    skipPptEvidenceCheckRef.current = false;
    if (text === '去Canva编辑') {
      toast('已打开 Canva 编辑页（演示）');
      return;
    }
    if (text === '同步Canva编辑结果') {
      if (entryContext?.source === 'insight') syncPosterCanvaResult();
      else toast('已同步 Canva 编辑结果（演示）');
      return;
    }
    if (entryContext?.source === 'more') {
      addMsg('user', text, selectedModel);
      addMsg('ai', replyForVideoStudio(text, aiVideoFocus), '本地 Mock');
      return;
    }
    if (entryContext?.source === 'insight') {
      enqueuePosterTurn(text);
      return;
    }
    if (text === '填写任务提案' || text === '填写主KV需求') {
      startTaskProposal();
      return;
    }
    if (text === '添加会议参考资料') {
      openMaterialPicker('workspace', '视觉参考');
      return;
    }
    if (text === '新增场次' || text === '创建场次' || text === '上传会议信息' || text === '填写会议信息') {
      addMsg('user', text, selectedModel);
      if (!meetingMaterials.mainKvUrl) {
        addMsg('ai', '请先确认主KV。', '本地 Mock');
        return;
      }
      if (!meetingMaterials.templatesReady) {
        addMsg('ai', '请先生成会议模板，再填写会议信息。', '本地 Mock', ['生成会议模板']);
        return;
      }
      if (text === '新增场次' || text === '创建场次') beginMeetingInfoForm();
      else openMeetingInfoForm();
      addMsg('ai', '请填写场次名称，然后下载会议信息模板并上传。', '本地 Mock');
      return;
    }
    if (text === '查看会议模板') {
      addMsg('user', text, selectedModel);
      runWorkspaceMockCommand(text);
      return;
    }
    if (
      text === '生成故事线' ||
      text === '生成故事线/大纲' ||
      text === '下一步：生成故事线' ||
      text === '下一步：生成故事线/大纲'
    ) {
      if (omitsStoryline(flowEntry, entryContext?.source)) {
        toast(skippedFlowMessage(flowEntry, entryContext?.source, 'storyline'));
        return;
      }
      openStoryline();
      return;
    }
    if (text === '相关文献推荐') {
      openLiteratureRecommend(state.active === 'storyline' ? 'storyline' : 'brief');
      return;
    }
    if (text === '下一步：相关文献推荐') {
      if (omitsStoryline(flowEntry, entryContext?.source)) {
        toast(skippedFlowMessage(flowEntry, entryContext?.source, 'storyline'));
        return;
      }
      openStoryline();
      return;
    }
    if (text === '切换到 Agent 模式') {
      toast('已在执行模式，可直接下达修改或生成指令');
      return;
    }
    if (text === '继续完善计划') {
      setInputValue('请补充验收标准、风险点与优先级：');
      toast('可继续补充计划细节');
      return;
    }
    if (text === '按此计划执行') {
      addMsg('user', text, selectedModel);
      addMsg(
        'ai',
        '开始按计划执行。你可以指定从哪一步开始，或直接下达生成指令。',
        selectedModel,
        ['生成PPT', '生成图片', '生成图文']
      );
      return;
    }
    if (runDemoScenarioScript(text, { addUserMessage: true })) return;
    addMsg('user', text, selectedModel);
    if (runWorkspaceMockCommand(text)) return;
    if (
      text.includes('Veeva') ||
      text.includes('veeva') ||
      text.includes('提交当前') ||
      (text.includes('提交') && text.includes('审批'))
    ) {
      runSubmit({ skipUserMsg: true });
      return;
    }

    const activeTab = stateRef.current.active;
    const wizard = pptWizardRef.current;
    const visualWiz = visualWizardRef.current;

    if (visualWiz?.active) {
      handleVisualWizardReply(text);
      return;
    }

    if (text === '上传热点洞察素材') {
      topicInsightUploadPendingRef.current = true;
      openMaterialPicker('workspace', HOT_INSIGHT_CATEGORY);
      return;
    }
    if (text === '使用已有素材继续') {
      const note = pendingTopicInsightNoteRef.current || getRecentUserContext(text);
      pendingTopicInsightNoteRef.current = '';
      runTopicInsightAgent(note, { skipUserMsg: true, forceSkill: 'B' });
      return;
    }
    if (text === '基于所选话题生成文案') {
      runCopy(undefined, { skipUserMsg: true });
      return;
    }
    if (text === '基于所选话题生成PPT大纲') {
      startPptFlow(getRecentUserContext(text), { skipUserMsg: true, path: 'outline' });
      return;
    }
    if (text === '基于所选话题生成图片') {
      startVisualFlow(getRecentUserContext(text), { skipUserMsg: true });
      return;
    }

    if (text === '自由探索') {
      showFlexibleWorkflowGuide();
      return;
    }
    if (text === '标准流程：洞察→文案') {
      runInsight('按标准流程生成话题洞察', { skipUserMsg: true });
      return;
    }
    if (text === '直接生成文案') {
      runCopy(getRecentUserContext(text), { skipUserMsg: true });
      return;
    }
    if (text === '直接生成图片') {
      const templateHint =
        entryContext?.intent === 'visual-template' ? entryContext.templateTitle : undefined;
      startVisualFlow(getRecentUserContext(text), { skipUserMsg: true, templateHint });
      return;
    }
    if (text === '先大纲后PPT' || text === '生成PPT大纲') {
      startPptFlow(getRecentUserContext(text), { skipUserMsg: true, path: 'outline' });
      return;
    }
    if (text === '直接生成PPT') {
      startPptFlow(getRecentUserContext(text), { skipUserMsg: true, path: 'direct' });
      return;
    }
    if (text === '直接生成视频' || text === '跳过脚本直接生成') {
      startVideoFlow(getRecentUserContext(text), { skipUserMsg: true });
      return;
    }
    if (text === '重试') {
      retryLastAi();
      return;
    }
    if (text.includes('开始生成PPT')) {
      startPptFlow(text, { skipUserMsg: true });
      return;
    }
    if (text.includes('开始生成配图') || text.includes('开始生成图片')) {
      const templateHint =
        entryContext?.intent === 'visual-template' ? entryContext.templateTitle : undefined;
      startVisualFlow(text, { skipUserMsg: true, templateHint });
      return;
    }
    if (text.includes('开始生成话题洞察') || isInsightQuickAction(text)) {
      runInsight(text, { skipUserMsg: true });
      return;
    }
    if (text.includes('开始生成文案')) {
      runCopy(text, { skipUserMsg: true });
      return;
    }
    if (text === '选用内置模板') {
      const note = getRecentUserContext(text);
      openImageTemplatePicker(note, entryContext?.templateTitle || '');
      return;
    }
    if (text === '直接开始') {
      dispatchUserIntent(text, true);
      return;
    }

    if (text.includes('查看大纲')) {
      openPptOutlineTab();
      return;
    }
    if (text === '返回 PPT 生成') {
      setState((prev) => ({ ...prev, active: 'ppt-design' }));
      return;
    }
    if (text === '重新生成视频') {
      confirmVideoRender();
      return;
    }
    if (text.includes('生成设计')) {
      confirmPptDesigns();
      return;
    }
    if (text.includes('从文案生成大纲')) {
      outlineFromCopy();
      return;
    }
    if (wizard?.active) {
      handlePptWizardReply(text, inputValue.trim());
      return;
    }
    if (text.includes('生成大纲')) {
      if (stateRef.current.active === 'ppt-outline' || pptOutline) {
        setState((prev) => ({ ...prev, active: 'ppt-outline' }));
        return;
      }
    }
    if (shouldPreferVisualFlow(entryContext, text)) {
      const templateHint =
        entryContext?.intent === 'visual-template' ? entryContext.templateTitle : undefined;
      startVisualFlow(text, { skipUserMsg: true, templateHint });
      return;
    }
    const inPptEntry = isPptEntryIntent(entryContext);
    const parsedAud = parseAudience(text);
    const parsedScen = parseScenario(text);
    if (
      inPptEntry &&
      (parsedAud || parsedScen) &&
      text.trim().length <= 24 &&
      !text.includes('生成文案')
    ) {
      startPptFlow(text, { skipUserMsg: true });
      return;
    }
    if (text.includes('编辑器') || text === '打开视觉编辑器') {
      const idx = selectedImages.findIndex(Boolean);
      const pick = idx >= 0 ? idx : 0;
      openImageEditor(generatedImages[pick] || posterData, pick);
      return;
    }
    if (text.includes('视频')) {
      if (isVideoStudioFlow()) {
        const action = matchVideoStudioCommand(text);
        if (action) applyVideoStudioAction(action);
        return;
      }
      if (text === '重新生成视频' && videoResult) {
        confirmVideoRender();
      } else {
        startVideoFlow(getRecentUserContext(text), { skipUserMsg: true });
      }
      return;
    }
    if (
      text.includes('Veeva') ||
      text.includes('veeva') ||
      text.includes('提交当前') ||
      (text.includes('提交') && text.includes('审批'))
    ) {
      runSubmit({ skipUserMsg: true });
      return;
    }
    if (text.includes('文案') && (text.includes('生成') || text.includes('批量'))) {
      runCopy(text, { skipUserMsg: true });
      return;
    }
    if (text.includes('生成文案')) {
      runCopy(text, { skipUserMsg: true });
      return;
    }
    if (
      (text.includes('图片') || text.includes('配图') || text.includes('海报')) &&
      !text.includes('团队修改邀请')
    ) {
      const templateHint =
        entryContext?.intent === 'visual-template' && entryContext.templateTitle
          ? entryContext.templateTitle
          : undefined;
      startVisualFlow(text, { skipUserMsg: true, templateHint });
      return;
    }
    if (text.includes('PPT') || text.includes('ppt')) {
      startPptFlow(text, { skipUserMsg: true });
      return;
    }
    if (text.includes('团队') && text.includes('修改')) {
      if (text.includes('整合') || text.includes('反馈')) {
        runTeam({ skipUserMsg: true, feedback: text });
      } else {
        openTeamReview(resolveTeamReviewType(text, activeTab));
      }
      return;
    }
    dispatchUserIntent(text, true);
  };

  const nextPrompts = (): string[] => {
    const hideInsight = omitsTopicInsight(flowEntry, entryContext?.source);
    const base = hideInsight
      ? ['直接生成文案', '直接生成图片', '直接生成PPT', '直接生成视频']
      : ['生成话题洞察', '直接生成文案', '直接生成图片', '直接生成PPT', '直接生成视频'];
    const prompts = state.visual && generatedImages.length
      ? ['进入团队修改', '提交当前版本到Veeva Vault', '直接生成PPT', '直接生成视频']
      : state.copy || state.insight
        ? ['生成图片', '生成PPT大纲', '直接生成视频', '提交当前版本到Veeva Vault']
        : base;
    return isPromoSlideFlow() ? prompts.filter((prompt) => !/veeva/i.test(prompt)) : prompts;
  };

  const lockFlowEntry = (next: ContentFlowEntry | null) => {
    if (!next) return;
    setFlowEntry((prev) => nextLockedFlowEntry(prev, next));
  };

  const addTab = (key: TabKey) => {
    lockFlowEntry(flowEntryFromTab(key));
    setState(prev => {
      if (!prev.tabs.includes(key)) {
        return { ...prev, tabs: [...prev.tabs, key], active: key };
      }
      return { ...prev, active: key };
    });
  };

  const isVideoStudioFlow = () => entryContext?.source === 'more';

  const applyVideoStudioAction = (action: VideoStudioAction) => {
    const result = reduceVideoStudio(videoStudioRef.current, action);
    setVideoStudio(result.state);
    setState((prev) => ({
      ...prev,
      videoBrief: result.state.briefConfirmed,
      videoHero: result.state.heroReady,
      videoStoryboard: result.state.storyboardReady,
      videoFrames: result.state.framesReady,
      videoRender: result.state.clipsReady || result.state.finalReady || prev.videoRender,
      team: result.state.teamReady || prev.team,
      submit: result.state.submitted || prev.submit,
    }));
    if (result.tab) addTab(result.tab);
    if (result.syncVideo) {
      const version = getPatientEducationVideoVersion();
      setVideoResult(toVideoResult(result.state));
      setVideoVersions([version]);
      setSelectedVideoVersionId(version.id);
    }
    if (result.aiHtml) {
      addMsg('ai', result.aiHtml.replace(/\n/g, '<br>'), '本地 Mock');
    }
    if (result.toast) toast(result.toast);
    if (result.openTeam) {
      window.setTimeout(() => openTeamReview('video'), 0);
    }
  };

  const clearDemoTimers = () => {
    demoTimersRef.current.forEach((timer) => clearTimeout(timer));
    demoTimersRef.current = [];
  };

  const demoSleep = (ms: number) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        demoTimersRef.current = demoTimersRef.current.filter((item) => item !== timer);
        resolve();
      }, ms);
      demoTimersRef.current.push(timer);
    });

  const escapeDemoHtml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const formatDemoStreamText = (value: string) =>
    escapeDemoHtml(value)
      .replace(/\n/g, '<br>')
      .replace(/• /g, '&bull; ');

  const streamDemoAiMessage = async (text: string, quick: string[] = []) => {
    const streamId = `demo-stream-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const marker = `<!--${streamId}-->`;
    setMessages((prev) => [...prev, { role: 'ai', html: marker, model: 'GPT-5.5', quick: [] }]);
    let visible = '';
    for (let i = 0; i < text.length; i += 2) {
      visible += text.slice(i, i + 2);
      setMessages((prev) =>
        prev.map((msg) =>
          msg.html.includes(marker)
            ? { ...msg, html: `${marker}${formatDemoStreamText(visible)}`, quick: [] }
            : msg
        )
      );
      await demoSleep(8);
    }
    setMessages((prev) =>
      prev.map((msg) =>
        msg.html.includes(marker)
          ? { ...msg, html: `${marker}${formatDemoStreamText(text)}`, quick }
          : msg
      )
    );
  };

  const publishAcademicDemoImage = (kind: 'poster' | 'case-card') => {
    const image = getAcademicDemoImage(kind);
    setGeneratedImages((prev) => (kind === 'poster' ? [image.dataUrl] : [...prev, image.dataUrl]));
    setGeneratedImageMeta((prev) =>
      kind === 'poster'
        ? [{ copyTitle: image.copyTitle, copyIndex: -1, imageIndex: 0 }]
        : [...prev, { copyTitle: image.copyTitle, copyIndex: -1, imageIndex: prev.length }]
    );
    setSelectedImages((prev) => (kind === 'poster' ? [true] : [...prev, true]));
    setImageReviewOrigins([]);
    setImageReviewStatuses([]);
    addTab('visual');
    setState((prev) => ({ ...prev, visual: true, active: 'visual' }));
  };

  const runDemoLoadingStep = async (title: string, task: () => Promise<void>) => {
    setIsGenerating(true);
    showLoading(title);
    try {
      await demoSleep(1000);
      clearLoadingMessages();
      await task();
      lastAiRetryRef.current = null;
    } catch (e) {
      clearLoadingMessages();
      const msg = e instanceof Error ? e.message : '演示脚本执行失败';
      addMsg('ai', `<span class="workspace-error-message">生成失败：${msg}</span>`, 'DeepSeek-V3.1', ['重试']);
      toast(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const runAcademicCaseCardDemo = () => {
    setDemoScriptStep('complete');
    void runDemoLoadingStep('正在生成病例卡', async () => {
      await streamDemoAiMessage(ACADEMIC_DEMO_TEXT.caseGenerating);
      await demoSleep(5000);
      publishAcademicDemoImage('case-card');
      await streamDemoAiMessage(ACADEMIC_DEMO_TEXT.caseDone, [...ACADEMIC_DEMO_BUTTONS.caseNext]);
    });
  };

  const runAcademicPosterDemo = () => {
    setDemoScriptStep('after-poster');
    void runDemoLoadingStep('正在生成会议海报', async () => {
      await streamDemoAiMessage(ACADEMIC_DEMO_TEXT.posterGenerating);
      await demoSleep(5000);
      publishAcademicDemoImage('poster');
      await streamDemoAiMessage(ACADEMIC_DEMO_TEXT.posterDone, [...ACADEMIC_DEMO_BUTTONS.posterNext]);
    });
  };

  const runAcademicDemoScript = (
    text: string,
    opts?: { addUserMessage?: boolean; forceStart?: boolean }
  ): boolean => {
    const shouldUseAcademicScript =
      isDemoMode() && demoScenario === 'academic' && (opts?.forceStart || demoScriptStep !== 'idle');
    if (!shouldUseAcademicScript) return false;
    if (isGenerating) {
      toast('请等待当前演示步骤完成');
      return true;
    }

    const currentStep = opts?.forceStart ? 'idle' : demoScriptStep;
    if (opts?.addUserMessage) {
      addMsg('user', text, selectedModel);
    }

    if (currentStep === 'idle') {
      setDemoScriptStep('await-scene');
      void runDemoLoadingStep('正在理解创作需求', async () => {
        await streamDemoAiMessage(ACADEMIC_DEMO_TEXT.askScene, [...ACADEMIC_DEMO_BUTTONS.scene]);
      });
      return true;
    }

    if (currentStep === 'await-scene') {
      setDemoScriptStep('await-format');
      void runDemoLoadingStep('正在识别应用场景', async () => {
        await streamDemoAiMessage(ACADEMIC_DEMO_TEXT.askFormat, [...ACADEMIC_DEMO_BUTTONS.format]);
      });
      return true;
    }

    if (currentStep === 'await-format') {
      setDemoScriptStep('await-brief');
      void runDemoLoadingStep('正在确认内容形式', async () => {
        await streamDemoAiMessage(ACADEMIC_DEMO_TEXT.askBrief, [...ACADEMIC_DEMO_BUTTONS.direct]);
      });
      return true;
    }

    if (currentStep === 'await-brief') {
      runAcademicPosterDemo();
      return true;
    }

    if (currentStep === 'after-poster' && text === '生成病例卡') {
      setDemoScriptStep('await-case-card');
      return true;
    }

    if (currentStep === 'after-poster' && (text.includes('PPT') || text.includes('新闻'))) {
      void runDemoLoadingStep('正在读取预置分支', async () => {
        await streamDemoAiMessage(
          '该按钮已记录为后续演示分支。本场景当前继续演示「病例卡」生成，请点击【生成病例卡】或直接补充病例卡需求。',
          [...ACADEMIC_DEMO_BUTTONS.posterNext]
        );
      });
      return true;
    }

    if (currentStep === 'after-poster' || currentStep === 'await-case-card') {
      runAcademicCaseCardDemo();
      return true;
    }

    if (currentStep === 'complete') {
      void runDemoLoadingStep('正在读取预置素材', async () => {
        await streamDemoAiMessage(
          '当前学术传播会议演示脚本已完成。本轮结果均为预置素材，您可以在右侧继续查看和编辑海报与病例卡。',
          [...ACADEMIC_DEMO_BUTTONS.caseNext]
        );
      });
      return true;
    }

    return false;
  };

  const publishPatientVideoScript = () => {
    setVideoResult(PATIENT_EDUCATION_VIDEO_SCRIPT_01);
    setVideoVersions([]);
    setSelectedVideoVersionId(null);
    addTab('video-render');
    setState((prev) => ({ ...prev, videoRender: true, active: 'video-render' }));
  };

  const publishPatientVideoResult = () => {
    const version = getPatientEducationVideoVersion();
    setVideoVersions([version]);
    setSelectedVideoVersionId(version.id);
    addTab('video-render');
    setState((prev) => ({ ...prev, videoRender: true, active: 'video-render' }));
  };

  const runPatientEducationVideoGeneration = () => {
    setDemoScriptStep('video-ready');
    setIsGenerating(true);
    showLoading('正在分析视频脚本');
    void (async () => {
      try {
        const stages = ['正在分析视频脚本...', '正在生成分镜...', '正在匹配数字素材...', '正在生成视频...'];
        for (const stage of stages) {
          showLoading(stage);
          await demoSleep(900);
        }
        clearLoadingMessages();
        await streamDemoAiMessage(PATIENT_VIDEO_DEMO_TEXT.videoGenerating);
        await demoSleep(5000);
        publishPatientVideoResult();
        await streamDemoAiMessage(PATIENT_VIDEO_DEMO_TEXT.videoDone, [...PATIENT_VIDEO_DEMO_BUTTONS.videoNext]);
      } catch (e) {
        clearLoadingMessages();
        const msg = e instanceof Error ? e.message : '生成失败';
        addMsg('ai', `<span class="workspace-error-message">生成失败：${msg}</span>`, 'GPT-5.5', ['重试']);
        toast(msg);
      } finally {
        setIsGenerating(false);
      }
    })();
  };

  const runPatientEducationVideoDemoScript = (
    text: string,
    opts?: { addUserMessage?: boolean; forceStart?: boolean }
  ): boolean => {
    const shouldUsePatientVideoScript =
      isDemoMode() && demoScenario === 'patient-education' && (opts?.forceStart || demoScriptStep !== 'idle');
    if (!shouldUsePatientVideoScript) return false;
    if (isGenerating) {
      toast('请等待当前演示步骤完成');
      return true;
    }

    const currentStep = opts?.forceStart ? 'idle' : demoScriptStep;
    if (opts?.addUserMessage) {
      addMsg('user', text, selectedModel);
    }

    if (currentStep === 'idle') {
      setDemoScriptStep('await-video-choice');
      void runDemoLoadingStep('正在理解创作需求', async () => {
        await streamDemoAiMessage(PATIENT_VIDEO_DEMO_TEXT.recognized, [...PATIENT_VIDEO_DEMO_BUTTONS.firstChoice]);
      });
      return true;
    }

    if (currentStep === 'await-video-choice') {
      if (text === '生成视频') {
        publishPatientVideoScript();
        runPatientEducationVideoGeneration();
        return true;
      }
      setDemoScriptStep('script-ready');
      void runDemoLoadingStep('正在生成视频脚本', async () => {
        await streamDemoAiMessage(PATIENT_VIDEO_DEMO_TEXT.scriptGenerating);
        await demoSleep(3000);
        publishPatientVideoScript();
        await streamDemoAiMessage(PATIENT_VIDEO_DEMO_TEXT.scriptDone, [...PATIENT_VIDEO_DEMO_BUTTONS.scriptReady]);
      });
      return true;
    }

    if (currentStep === 'script-ready') {
      if (text === '编辑脚本') {
        void runDemoLoadingStep('正在打开视频脚本', async () => {
          publishPatientVideoScript();
          await streamDemoAiMessage('已打开右侧视频脚本，您可以查看分镜内容。', [
            ...PATIENT_VIDEO_DEMO_BUTTONS.scriptReady,
          ]);
        });
        return true;
      }
      runPatientEducationVideoGeneration();
      return true;
    }

    if (currentStep === 'video-ready') {
      void runDemoLoadingStep('正在读取患者教育素材', async () => {
        await streamDemoAiMessage(PATIENT_VIDEO_DEMO_TEXT.videoDone, [...PATIENT_VIDEO_DEMO_BUTTONS.videoNext]);
      });
      return true;
    }

    return false;
  };

  const publishHcpPptOutline = () => {
    setPptOutline(HCP_PPT_OUTLINE_01);
    setPptVersions([]);
    setPptResult(null);
    setPptOutlineGenSnapshot(null);
    setSelectedPptVersionId(null);
    setSelectedPptTemplateId(null);
    addTab('ppt-outline');
    setState((prev) => ({ ...prev, pptOutline: true, active: 'ppt-outline' }));
  };

  const publishHcpPptResult = () => {
    const version = HCP_PPT_RESULT_01;
    setPptOutline(HCP_PPT_OUTLINE_01);
    setPptVersions([version]);
    setSelectedPptVersionId(version.id);
    setPptResult({
      title: HCP_PPT_OUTLINE_01.title,
      slides: stampSlidesWithOutlinePageIds(version.slides, HCP_PPT_OUTLINE_01),
    });
    setPptOutlineGenSnapshot(captureOutlineGenSnapshot(HCP_PPT_OUTLINE_01, selectedPptTemplateId));
    seedPptVersionMocks();
    addTab('ppt-outline');
    addTab('ppt-design');
    setState((prev) => ({
      ...prev,
      pptOutline: true,
      pptDesign: true,
      active: 'ppt-design',
    }));
  };

  const runHcpPptDemoScript = (
    text: string,
    opts?: { addUserMessage?: boolean; forceStart?: boolean }
  ): boolean => {
    const shouldUseHcpPptScript =
      isDemoMode() && demoScenario === 'hcp' && (opts?.forceStart || demoScriptStep !== 'idle');
    if (!shouldUseHcpPptScript) return false;
    if (isGenerating) {
      toast('请等待当前演示步骤完成');
      return true;
    }

    const currentStep = opts?.forceStart ? 'idle' : demoScriptStep;
    if (opts?.addUserMessage) {
      addMsg('user', text, selectedModel);
    }

    if (currentStep === 'idle') {
      setDemoScriptStep('hcp-await-scene');
      void runDemoLoadingStep('正在理解创作需求', async () => {
        await streamDemoAiMessage(HCP_PPT_DEMO_TEXT.askScene, [...HCP_PPT_DEMO_BUTTONS.scene]);
      });
      return true;
    }

    if (currentStep === 'hcp-await-scene') {
      setDemoScriptStep('hcp-await-requirements');
      void runDemoLoadingStep('正在识别应用场景', async () => {
        await streamDemoAiMessage(HCP_PPT_DEMO_TEXT.askRequirements, [...HCP_PPT_DEMO_BUTTONS.direct]);
      });
      return true;
    }

    if (currentStep === 'hcp-await-requirements') {
      setDemoScriptStep('hcp-await-path');
      void runDemoLoadingStep('正在确认PPT生成路径', async () => {
        await streamDemoAiMessage(HCP_PPT_DEMO_TEXT.askPath, [...HCP_PPT_DEMO_BUTTONS.path]);
      });
      return true;
    }

    if (currentStep === 'hcp-await-path') {
      if (text.includes('PPT') && !text.includes('大纲')) {
        setDemoScriptStep('hcp-complete');
        void runDemoLoadingStep('正在生成PPT', async () => {
          await streamDemoAiMessage(HCP_PPT_DEMO_TEXT.pptGenerating);
          await demoSleep(3000);
          publishHcpPptResult();
          await streamDemoAiMessage(HCP_PPT_DEMO_TEXT.pptDone, [...HCP_PPT_DEMO_BUTTONS.done]);
        });
        return true;
      }

      setDemoScriptStep('hcp-outline-ready');
      void runDemoLoadingStep('正在生成PPT大纲', async () => {
        await streamDemoAiMessage(HCP_PPT_DEMO_TEXT.outlineGenerating);
        await demoSleep(3000);
        publishHcpPptOutline();
        await streamDemoAiMessage(HCP_PPT_DEMO_TEXT.outlineDone, [...HCP_PPT_DEMO_BUTTONS.outlineDone]);
      });
      return true;
    }

    if (currentStep === 'hcp-outline-ready') {
      setDemoScriptStep('hcp-complete');
      void runDemoLoadingStep('正在生成PPT', async () => {
        await streamDemoAiMessage(HCP_PPT_DEMO_TEXT.pptGenerating);
        await demoSleep(3000);
        publishHcpPptResult();
        await streamDemoAiMessage(HCP_PPT_DEMO_TEXT.pptDone, [...HCP_PPT_DEMO_BUTTONS.done]);
      });
      return true;
    }

    if (currentStep === 'hcp-complete') {
      void runDemoLoadingStep('正在读取预置PPT', async () => {
        publishHcpPptResult();
        await streamDemoAiMessage(HCP_PPT_DEMO_TEXT.pptDone, [...HCP_PPT_DEMO_BUTTONS.done]);
      });
      return true;
    }

    return false;
  };

  const runDemoScenarioScript = (
    text: string,
    opts?: { addUserMessage?: boolean; forceStart?: boolean }
  ): boolean => {
    if (!isDemoMode()) return false;

    if (demoScenario === 'academic') {
      return runAcademicDemoScript(text, opts);
    }

    if (demoScenario === 'patient-education') {
      return runPatientEducationVideoDemoScript(text, opts);
    }

    if (demoScenario === 'hcp') {
      return runHcpPptDemoScript(text, opts);
    }

    if (isGenerating) {
      toast('请等待当前演示步骤完成');
      return true;
    }

    if (opts?.addUserMessage) {
      addMsg('user', text, selectedModel);
    }

    void runDemoLoadingStep('正在读取演示脚本', async () => {
      const scenarioLabel = demoScenario === 'hcp' ? 'HCP沟通' : '患者教育';
      await streamDemoAiMessage(
        `当前演示场景为【${scenarioLabel}】。该场景脚本尚未配置完成。\n\n请切换到【学术会议】后重新点击开始创作，或继续提供该场景的固定脚本，我会按相同机制接入。`,
        ['生成图片', '生成PPT大纲', '直接生成视频']
      );
    });
    return true;
  };

  useEffect(() => {
    return () => clearDemoTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 组件卸载时清理演示脚本定时器
  }, []);

  const openPptOutlineTab = () => {
    if (!pptOutline) {
      toast('请先生成页面脚本');
      return;
    }
    const wasHidden = !stateRef.current.tabs.includes('ppt-outline');
    addTab('ppt-outline');
    setState((prev) => ({ ...prev, pptOutline: true }));
    if (wasHidden) {
      addMsg(
        'ai',
        `已打开「页面脚本」，共 ${outlinePageCount(pptOutline)} 页。`,
        'DeepSeek-V3.1',
        ['生成设计', '返回 PPT 生成']
      );
    }
  };

  const openDetail = (title: string, body: string) => {
    setModalContent({ title, body });
    setShowModal(true);
  };

  const importLocalPptVersion = (file: File) => {
    const isPpt = /\.pptx?$/i.test(file.name);
    if (!isPpt) {
      toast('请选择 PPT 或 PPTX 文件');
      return;
    }
    const sourceSlides =
      pptResult?.slides?.length
        ? pptResult.slides
        : pptVersions.find((version) => version.id === selectedPptVersionId)?.slides ||
          pptVersions[0]?.slides ||
          pptWithLangNotes(WORKSPACE_MOCK_PPT).slides;
    const slides = sourceSlides.map((slide, index) => ({
      ...slide,
      title: index === 0 ? file.name.replace(/\.(pptx?)$/i, '') : slide.title,
    }));
    const fileUrl = URL.createObjectURL(file);
    const currentId = selectedPptVersionId || pptVersions[0]?.id;
    if (currentId && pptVersions.length) {
      setPptVersions((prev) =>
        prev.map((version) =>
          version.id === currentId
            ? {
                ...version,
                name: `${file.name.replace(/\.(pptx?)$/i, '')}（本地导入）`,
                styleTag: '本地版本',
                description: `已用本地文件「${file.name}」覆盖当前在线版本`,
                slides,
                fileName: file.name,
                fileUrl,
              }
            : version
        )
      );
      setSelectedPptVersionId(currentId);
    } else {
      const imported = {
        id: `imported-${Date.now()}`,
        name: `${file.name.replace(/\.(pptx?)$/i, '')}（本地导入）`,
        styleTag: '本地版本',
        description: `已用本地文件「${file.name}」覆盖当前在线版本`,
        slides,
        fileName: file.name,
        fileUrl,
      };
      setPptVersions([imported]);
      setSelectedPptVersionId(imported.id);
    }
    setPptResult({
      title: file.name.replace(/\.(pptx?)$/i, '') || pptResult?.title || WORKSPACE_MOCK_PPT_OUTLINE.title,
      slides,
    });
    seedPptVersionMocks();
    setState((prev) => ({
      ...prev,
      tabs: prev.tabs.includes('ppt-design') ? prev.tabs : [...prev.tabs, 'ppt-design'],
      active: 'ppt-design',
      pptDesign: true,
    }));
    toast(`已用「${file.name}」覆盖当前在线版本`);
  };

  const importLocalPosterVersion = (file: File) => {
    const apply = (imageUrl: string) => {
      const title = file.name.replace(/\.[^.]+$/, '') || MOCK_POSTER_VERSIONS.current.title;
      seedVisualTasks('poster');
      openMockImageInPreview(imageUrl, `${title}（本地导入）`, 'poster');
      toast(`已导入本地版本「${file.name}」`);
    };
    if (file.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(file.name)) {
      const reader = new FileReader();
      reader.onload = () => apply(String(reader.result || MOCK_POSTER_VERSIONS.current.dataUrl));
      reader.onerror = () => toast('读取本地文件失败');
      reader.readAsDataURL(file);
      return;
    }
    apply(MOCK_POSTER_VERSIONS.current.dataUrl);
  };

  const openVisualEditor = (src: string, target: EditorTarget, initialSvg?: string) => {
    let svg = initialSvg?.trim() || undefined;
    if (!svg && src.startsWith('data:image/svg+xml')) {
      svg = parseSvgFromDataUrl(src);
    }
    setEditorTarget(target);
    setEditorSrc(src);
    setEditorSvg(svg);
    setDrawerOpen(true);
    setShowModal(false);
  };

  const openImageEditor = (src: string, index: number) => {
    if (
      (flowEntry === 'posterPlanB' || entryContext?.source === 'poster-plan-b') &&
      previewedImageAssetKey === 'poster'
    ) {
      const request =
        posterPlanB.requests.find((item) => item.id === posterPlanB.currentRequestId) ||
        posterPlanB.requests.find((item) => item.posterUrl === src);
      if (request) {
        openVisualEditor(
          src,
          { kind: 'poster-plan-b', requestId: request.id },
          parseSvgFromDataUrl(src)
        );
        return;
      }
    }
    if (
      (flowEntry === 'posterPlanCKv' ||
        flowEntry === 'posterPlanCDirect' ||
        entryContext?.source === 'poster-plan-c' ||
        posterPlanC.route !== 'pending') &&
      previewedImageAssetKey === 'poster'
    ) {
      const request =
        posterPlanC.requests.find((item) => item.id === posterPlanC.currentRequestId) ||
        posterPlanC.requests.find((item) => item.posterUrl === src);
      if (request) {
        openVisualEditor(
          src,
          { kind: 'poster-plan-c', requestId: request.id },
          parseSvgFromDataUrl(src)
        );
        return;
      }
    }
    if (longImageOutline || previewedImageAssetKey === 'poster' || previewedImageAssetKey === 'mobile') {
      openVisualEditor(src, { kind: 'long-image', index }, parseSvgFromDataUrl(src));
      return;
    }
    openVisualEditor(src, { kind: 'image', index });
  };

  const openPptSlideEditor = (index: number) => {
    if (!pptResult?.slides[index]) return;
    const slide = pptResult.slides[index];
    openVisualEditor(slideToPreviewUrl(slide), { kind: 'ppt-slide', index }, slide.svg || slide.imageUrl);
  };

  const openMeetingCanvasEditor = (
    src: string,
    target: Extract<EditorTarget, { kind: 'meeting-poster' | 'meeting-ppt' }>,
    svg?: string
  ) => {
    openVisualEditor(src, target, svg || parseSvgFromDataUrl(src));
  };

  const touchActiveReviewTask = () => {
    if (!activeReviewTaskId) return;
    const task = getReviewTask(activeReviewTaskId);
    if (task && task.status !== 'completed') {
      upsertReviewTask({ ...task, status: 'in_progress' });
      refreshReviewTasks();
    }
  };

  const readCommentImageFile = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast('请选择图片文件');
      return null;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      toast('图片请小于 2.5MB');
      return null;
    }
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error || new Error('读取失败'));
      reader.readAsDataURL(file);
    });
  }, [toast]);

  const replyToPptComment = (taskId: string, commentId: string) => {
    const content = creatorReplyDrafts[commentId]?.trim() || '';
    const imageUrl = creatorReplyImageDrafts[commentId];
    if (!content && !imageUrl) return;
    const task = getReviewTask(taskId);
    if (!task) {
      toast('批注所属审阅任务不存在');
      return;
    }
    const now = Date.now();
    upsertReviewTask({
      ...task,
      pptComments: (task.pptComments || []).map((comment) =>
        comment.id === commentId
          ? {
              ...comment,
              replies: [
                ...(comment.replies || []),
                {
                  id: `reply_${now}_${Math.random().toString(36).slice(2, 8)}`,
                  authorRole: 'ops',
                  authorName: ROLE_PROFILES.ops.name,
                  content,
                  imageUrl,
                  createdAt: now,
                },
              ],
            }
          : comment
      ),
    });
    setCreatorReplyDrafts((prev) => ({ ...prev, [commentId]: '' }));
    setCreatorReplyImageDrafts((prev) => {
      const next = { ...prev };
      delete next[commentId];
      return next;
    });
    refreshReviewTasks();
    toast('回复已同步给审阅者');
  };

  const replyToCreatorAsReviewer = (commentId: string) => {
    const content = reviewerReplyDrafts[commentId]?.trim() || '';
    const imageUrl = reviewerReplyImageDrafts[commentId];
    if ((!content && !imageUrl) || !activeReviewTaskId) return;
    const task = getReviewTask(activeReviewTaskId);
    if (!task) return;
    const now = Date.now();
    upsertReviewTask({
      ...task,
      status: 'in_progress',
      pptComments: (task.pptComments || []).map((comment) =>
        comment.id === commentId
          ? {
              ...comment,
              replies: [
                ...(comment.replies || []),
                {
                  id: `reply_${now}_${Math.random().toString(36).slice(2, 8)}`,
                  authorRole: userRole,
                  authorName: ROLE_PROFILES[userRole].name,
                  content,
                  imageUrl,
                  createdAt: now,
                },
              ],
            }
          : comment
      ),
    });
    setReviewerReplyDrafts((prev) => ({ ...prev, [commentId]: '' }));
    setReviewerReplyImageDrafts((prev) => {
      const next = { ...prev };
      delete next[commentId];
      return next;
    });
    refreshReviewTasks();
    toast('回复已同步给内容创作者');
  };

  const acceptImageReview = (index: number) => {
    setImageReviewStatuses((statuses) => {
      const { statuses: aligned } = alignImageReviewArrays(
        generatedImages,
        imageReviewOrigins,
        statuses
      );
      const next = [...aligned];
      next[index] = 'accepted';
      return next;
    });
    setImageReviewOrigins((origins) => {
      const { origins: aligned } = alignImageReviewArrays(
        generatedImages,
        origins,
        imageReviewStatuses
      );
      const next = [...aligned];
      next[index] = generatedImages[index];
      return next;
    });
    toast(`已采纳配图 ${index + 1} 的修改`);
  };

  const rejectImageReview = (index: number) => {
    const { origins } = alignImageReviewArrays(
      generatedImages,
      generatedImageMeta,
      imageReviewOrigins,
      imageReviewStatuses
    );
    const original = origins[index];
    if (original) {
      setGeneratedImages((prev) => prev.map((img, i) => (i === index ? original : img)));
    }
    setImageReviewStatuses((statuses) => {
      const { statuses: aligned } = alignImageReviewArrays(
        generatedImages,
        imageReviewOrigins,
        statuses
      );
      const next = [...aligned];
      next[index] = 'rejected';
      return next;
    });
    toast(`配图 ${index + 1} 已恢复为原图`);
  };

  const acceptAllImageReviews = () => {
    const { origins, statuses } = alignImageReviewArrays(
      generatedImages,
      generatedImageMeta,
      imageReviewOrigins,
      imageReviewStatuses
    );
    setImageReviewStatuses(statuses.map((s) => (s === 'pending' ? 'accepted' : s)));
    setImageReviewOrigins(
      generatedImages.map((img, i) => (statuses[i] === 'pending' ? img : origins[i]))
    );
    toast('已采纳全部待审配图修改');
  };

  const rejectAllImageReviews = () => {
    const { origins, statuses } = alignImageReviewArrays(
      generatedImages,
      generatedImageMeta,
      imageReviewOrigins,
      imageReviewStatuses
    );
    setGeneratedImages((prev) =>
      prev.map((img, i) => (statuses[i] === 'pending' ? origins[i] ?? img : img))
    );
    setImageReviewStatuses((statuses) =>
      statuses.map((s) => (s === 'pending' ? 'rejected' : s))
    );
    toast('已全部恢复为原图');
  };

  const handleEditorUpdate = (dataUrl: string, svg?: string) => {
    if (editorTarget?.kind === 'image' || editorTarget?.kind === 'long-image') {
      const index = editorTarget.index;
      const nextUrl =
        editorTarget.kind === 'long-image' && svg ? svgToDataUrl(svg) : dataUrl;
      setGeneratedImages((prev) => {
        const oldUrl = prev[index];
        if (isReviewerRole(userRole) && oldUrl && oldUrl !== nextUrl) {
          setImageReviewOrigins((origins) => {
            const { origins: aligned } = alignImageReviewArrays(prev, origins, []);
            const next = [...aligned];
            if (!origins[index] || origins.length !== prev.length) {
              next[index] = oldUrl;
            }
            return next;
          });
          setImageReviewStatuses((statuses) => {
            const { statuses: aligned } = alignImageReviewArrays(prev, [], statuses);
            const next = [...aligned];
            next[index] = 'pending';
            return next;
          });
        }
        return prev.map((img, i) => (i === index ? nextUrl : img));
      });
      if (editorTarget.kind === 'long-image') {
        setWorkspacePreviewMaterial((prev) =>
          prev?.cat === '生成图片' ? { ...prev, contentUrl: nextUrl } : prev
        );
      }
      touchActiveReviewTask();
      toast(
        activeReviewTaskId && isReviewerRole(userRole)
          ? '配图已保存，待内容运营采纳或恢复原图'
          : editorTarget.kind === 'long-image'
            ? '长图已更新'
            : '图片已更新'
      );
    } else if (editorTarget?.kind === 'poster-plan-b') {
      const request = posterPlanB.requests.find(
        (item) => item.id === editorTarget.requestId
      );
      const nextUrl = svg ? svgToDataUrl(svg) : dataUrl;
      if (request) {
        setPosterPlanB((prev) => ({
          ...prev,
          requests: prev.requests.map((item) =>
            item.id === editorTarget.requestId ? { ...item, posterUrl: nextUrl } : item
          ),
        }));
        setGeneratedImages((prev) =>
          prev.map((image) => (image === request.posterUrl ? nextUrl : image))
        );
        setWorkspacePreviewMaterial((prev) =>
          prev?.cat === '生成图片' ? { ...prev, contentUrl: nextUrl } : prev
        );
      }
      toast('海报已更新');
    } else if (editorTarget?.kind === 'poster-plan-c') {
      const request = posterPlanC.requests.find(
        (item) => item.id === editorTarget.requestId
      );
      const nextUrl = svg ? svgToDataUrl(svg) : dataUrl;
      if (request) {
        setPosterPlanC((prev) => ({
          ...prev,
          requests: prev.requests.map((item) =>
            item.id === editorTarget.requestId ? { ...item, posterUrl: nextUrl } : item
          ),
        }));
        setGeneratedImages((prev) =>
          prev.map((image) => (image === request.posterUrl ? nextUrl : image))
        );
        setWorkspacePreviewMaterial((prev) =>
          prev?.cat === '生成图片' ? { ...prev, contentUrl: nextUrl } : prev
        );
      }
      toast('Plan C 海报/图片已更新');
    } else if (editorTarget?.kind === 'image-studio') {
      const productId = editorTarget.productId;
      const product = imageStudio.products.find((item) => item.id === productId);
      if (!product) return;
      const commitManualEdit = (nextSvg?: string, nextDataUrl?: string) => {
        const nextUrl = nextSvg ? svgToDataUrl(nextSvg) : nextDataUrl || dataUrl;
        const created: ImageStudioProduct = {
          ...product,
          id: `image_studio_manual_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          title: nextPosterTitle(posterTitleStem(product.title), imageStudio.products),
          imageUrl: nextUrl,
          svgMarkup: nextSvg || product.svgMarkup,
          createdAt: Date.now(),
          sourceProductId: product.id,
          originKind: 'manual',
          generationPrompt: undefined,
          status: 'ready',
          onCanvas: true,
          editable: product.editable,
        };
        setImageStudio((prev) => {
          const placed = nextPosterPlacementNear(prev.products, (product.naturalWidth || 0) >= (product.naturalHeight || 0), product);
          return {
            ...prev,
            products: [...prev.products, { ...created, ...placed }],
          };
        });
        setGeneratedImages((prev) => (prev.includes(nextUrl) ? prev : [...prev, nextUrl]));
        publishPosterChatImages(
          [{ ...created, imageUrl: nextUrl }],
          `已完成手动编辑，原图「${product.title}」仍保留在画布中。`
        );
        retargetPosterImageTab(product.id, created.id);
      };
      if (svg) {
        void inlineSvgImages(svg).then((inlined) => commitManualEdit(inlined));
      } else {
        commitManualEdit(undefined, dataUrl);
      }
      toast('已新增手动编辑结果，原图已保留');
    } else if (editorTarget?.kind === 'meeting-poster') {
      const nextUrl = svg ? svgToDataUrl(svg) : dataUrl;
      setMeetingMaterials((prev) => {
        if (editorTarget.source === 'session') {
          return {
            ...prev,
            sessions: prev.sessions.map((session) =>
              session.id === prev.currentSessionId ? { ...session, posterUrl: nextUrl } : session
            ),
          };
        }
        return {
          ...prev,
          templatePosterUrl: nextUrl,
          sessions: prev.sessions.map((session) =>
            session.posterReady
              ? {
                  ...session,
                  posterUpdateReasons: addMeetingUpdateReason(
                    session.posterUpdateReasons,
                    'template'
                  ),
                }
              : session
          ),
        };
      });
      toast('海报已更新');
    } else if (editorTarget?.kind === 'meeting-ppt') {
      const patchSlides = (slides: PptSlide[] | undefined) =>
        (slides || []).map((slide, index) =>
          index === editorTarget.index ? { ...slide, svg: svg || slide.svg } : slide
        );
      setMeetingMaterials((prev) => {
        if (editorTarget.source === 'session') {
          return {
            ...prev,
            sessions: prev.sessions.map((session) =>
              session.id === prev.currentSessionId
                ? { ...session, pptSlides: patchSlides(session.pptSlides) }
                : session
            ),
          };
        }
        return {
          ...prev,
          templatePptSlides: patchSlides(prev.templatePptSlides || MEETING_PPT_TEMPLATE_SLIDES),
          sessions: prev.sessions.map((session) =>
            session.pptReady
              ? {
                  ...session,
                  pptUpdateReasons: addMeetingUpdateReason(
                    session.pptUpdateReasons,
                    'template'
                  ),
                }
              : session
          ),
        };
      });
      toast(`第 ${editorTarget.index + 1} 页已更新`);
    } else if (editorTarget?.kind === 'ppt-slide' && pptResult) {
      const idx = editorTarget.index;
      const applySlideSvg = (nextSvg: string | undefined) => {
        const slides = pptResult.slides.map((s, i) =>
          i === idx ? { ...s, svg: nextSvg || s.svg, imageUrl: nextSvg ? undefined : s.imageUrl } : s
        );
        setPptResult({ ...pptResult, slides });
        if (selectedPptVersionId) {
          setPptVersions((prev) =>
            prev.map((v) =>
              v.id === selectedPptVersionId ? { ...v, slides } : v
            )
          );
        }
      };
      applySlideSvg(svg);
      if (svg) void inlineSvgImages(svg).then((inlined) => inlined !== svg && applySlideSvg(inlined));
      const slides = pptResult.slides;
      touchActiveReviewTask();
      toast(
        activeReviewTaskId && isReviewerRole(userRole)
          ? `第 ${slides[idx]?.page ?? idx + 1} 页已保存`
          : `第 ${slides[idx]?.page ?? idx + 1} 页已更新`
      );
    }
    setEditorSrc(
      (editorTarget?.kind === 'long-image' ||
        editorTarget?.kind === 'poster-plan-b' ||
        editorTarget?.kind === 'poster-plan-c' ||
        editorTarget?.kind === 'image-studio' ||
        editorTarget?.kind === 'meeting-poster' ||
        editorTarget?.kind === 'meeting-ppt') &&
      svg
        ? svgToDataUrl(svg)
        : dataUrl
    );
    if (svg) setEditorSvg(svg);
  };

  const handleEditorExport = () => {
    if (!editorSrc) return;
    const name =
      editorTarget?.kind === 'ppt-slide'
        ? `PPT-第${(editorTarget.index ?? 0) + 1}页.png`
        : editorTarget?.kind === 'poster-plan-b'
          ? '海报.png'
          : editorTarget?.kind === 'poster-plan-c'
            ? 'Plan-C-海报图片.png'
          : editorTarget?.kind === 'image-studio'
            ? '海报与图片.png'
        : editorTarget?.kind === 'long-image'
          ? '长图.png'
          : '配图编辑.png';
    downloadDataUrl(editorSrc, name);
    toast('已导出 PNG');
  };

  const openReviewTask = (taskId: string) => {
    const task = getReviewTask(taskId);
    if (!task) {
      toast('任务不存在');
      return;
    }
    updateTaskStatus(taskId, 'in_progress');
    refreshReviewTasks();
    setActiveReviewTaskId(taskId);
    setReviewPptPageIndex(0);
    setReviewPptNotes(
      (task.pptComments || []).reduce<Record<number, PptReviewComment[]>>((grouped, comment) => {
        grouped[comment.pageIndex] = [...(grouped[comment.pageIndex] || []), comment];
        return grouped;
      }, {})
    );
    setReviewPptNoteDraft('');
    setReviewerReplyDrafts({});
    openSession(task.sessionId);
    setPreviewPanelOpen(true);
    setCurrentScreen('workspace');
    const session = getSession(task.sessionId);
    const outlineReview = isPptOutlineReviewTask(task);
    const sessionHasPpt =
      Boolean(session?.workspace.pptResult?.slides?.length) ||
      Boolean(session?.workspace.pptVersions?.some((version) => version.slides?.length));
    if (task.contentType === 'ppt' && !outlineReview && !sessionHasPpt) {
      setPptOutline(pptOutlineForLang(getLang()));
      setPptVersions([pptWithLangNotes(WORKSPACE_MOCK_PPT)]);
      setSelectedPptVersionId(WORKSPACE_MOCK_PPT.id);
      setPptResult({
        title: WORKSPACE_MOCK_PPT.name,
        slides: pptWithLangNotes(WORKSPACE_MOCK_PPT).slides,
      });
    }
    const tabs = outlineReview
      ? ['ppt-outline' as TabKey]
      : task.contentType === 'ppt'
        ? ['ppt-design' as TabKey]
        : reviewerTabsForContentType(task.contentType, session?.workspace, task.contentItemId);
    setState((prev) => ({
      ...prev,
      active: tabs[0],
      tabs,
    }));
    if (task.contentItemId && session?.workspace.posterPlanB) {
      const planState = session.workspace.posterPlanB;
      const request = planState.requests.find((item) => item.id === task.contentItemId);
      if (request) {
        setPosterPlanB({ ...planState, currentRequestId: request.id });
        setWorkspacePreviewMaterial({
          id: -1,
          cat: '生成图片',
          title: request.title,
          meta: '系列海报',
          cms: false,
          def: false,
          addedAt: Date.now(),
          fileName: 'plan-b-poster.svg',
          contentType: 'image',
          contentUrl: request.posterUrl,
          mimeType: 'image/svg+xml',
        });
        setPreviewedImageAssetKey('poster');
        setSelectedImages(
          (session.workspace.generatedImages || []).map(
            (image) => image === request.posterUrl
          )
        );
      }
    }
    if (task.contentItemId && session?.workspace.posterPlanC) {
      const planState = session.workspace.posterPlanC;
      const request = planState.requests.find((item) => item.id === task.contentItemId);
      if (request) {
        setPosterPlanC({ ...planState, currentRequestId: request.id });
        setWorkspacePreviewMaterial({
          id: -1,
          cat: '生成图片',
          title: request.title,
          meta: 'Plan C 海报/图片',
          cms: false,
          def: false,
          addedAt: Date.now(),
          fileName: 'plan-c-poster.svg',
          contentType: 'image',
          contentUrl: request.posterUrl,
          mimeType: 'image/svg+xml',
        });
        setPreviewedImageAssetKey('poster');
        setSelectedImages(
          (session.workspace.generatedImages || []).map(
            (image) => image === request.posterUrl
          )
        );
      }
    }
    const revisionBase =
      sessionCopyRevisionBase(task.sessionId) ||
      task.copyRevisionBase ||
      task.baseCopyText ||
      '';
    const mergedRevisions = mergeSessionCopyRevisions(task.sessionId);
    if (revisionBase) setCopyRevisionBase(revisionBase);
    setCopyRevisions(
      mergedRevisions.length
        ? normalizeCopyRevisions(revisionBase, mergedRevisions)
        : normalizeCopyRevisions(revisionBase, task.copyRevisions ?? [])
    );
  };

  const applyFigmaCapture = useCallback(
    (preset: string) => {
      seedReviewTasksIfEmpty();
      seedSessionsIfEmpty();
      refreshReviewTasks();
      setSessions(loadAllSessions());
      isHydratingRef.current = true;

      const demoCopy =
        '肾脏健康常常被忽略。了解相关风险因素，出现疑问时请咨询专业医生。';
      const demoCopyEdited =
        '肾脏健康需要长期关注。了解相关风险因素，出现疑问时请咨询专业医生。';
      const sampleImages = [posterData, posterData];

      const loadDemo = () => {
        const session = getSession(DEMO_SESSION_ID);
        if (session) loadSessionIntoApp(session);
        setComposerIntake(false);
        setComposerScene(null);
        setComposerFormat(null);
        setPreviewChatSwapped(false);
        setComposerEntry(false);
        setPreviewPanelOpen(false);
        setCurrentScreen('workspace');
        return session;
      };

      switch (preset) {
        case 'home-ops':
          saveUserRole('ops');
          setUserRole('ops');
          setActiveReviewTaskId(null);
          setDrawerOpen(false);
          setCurrentScreen('home');
          break;
        case 'home-reviewer':
          saveUserRole('medical');
          setUserRole('medical');
          setActiveReviewTaskId(null);
          setDrawerOpen(false);
          setCurrentScreen('home');
          break;
        case 'library':
          saveUserRole('ops');
          setUserRole('ops');
          setActiveReviewTaskId(null);
          setDrawerOpen(false);
          setCurrentScreen('library');
          break;
        case 'workspace-copy': {
          saveUserRole('ops');
          setUserRole('ops');
          setActiveReviewTaskId(null);
          setDrawerOpen(false);
          const hcp = getSession('sess_demo_hcp');
          if (hcp) loadSessionIntoApp(hcp);
          setComposerIntake(false);
          setComposerScene(null);
          setComposerFormat(null);
          setPreviewChatSwapped(false);
          setComposerEntry(false);
          setPreviewPanelOpen(false);
          setCurrentScreen('workspace');
          setState((prev) => ({
            ...prev,
            tabs: ['copy'],
            active: 'copy',
            copy: true,
            visual: false,
            team: false,
          }));
          break;
        }
        case 'workspace-visual': {
          saveUserRole('ops');
          setUserRole('ops');
          setActiveReviewTaskId(null);
          setDrawerOpen(false);
          loadDemo();
          setGeneratedImages(sampleImages);
          setImageReviewOrigins([...sampleImages]);
          setImageReviewStatuses(['pending', null]);
          setSelectedImages([true, false]);
          setState((prev) => ({
            ...prev,
            tabs: ['visual'],
            active: 'visual',
            visual: true,
            copy: false,
            team: false,
          }));
          break;
        }
        case 'workspace-team': {
          saveUserRole('ops');
          setUserRole('ops');
          setActiveReviewTaskId(null);
          setDrawerOpen(false);
          loadDemo();
          setState((prev) => ({
            ...prev,
            tabs: ['team'],
            active: 'team',
            team: true,
          }));
          break;
        }
        case 'reviewer-copy': {
          saveUserRole('medical');
          setUserRole('medical');
          setDrawerOpen(false);
          loadDemo();
          setCopies([
            {
              title: '小红书疾病教育',
              body: demoCopyEdited,
              compliance: '已标注合规提示',
            },
          ]);
          setCopyRevisionBase(demoCopy);
          setCopyRevisions([
            createCopyRevision(demoCopy, demoCopyEdited, 'medical'),
          ]);
          setActiveReviewTaskId('rt_demo_medical');
          setState((prev) => ({
            ...prev,
            tabs: ['copy'],
            active: 'copy',
            copy: true,
          }));
          break;
        }
        case 'reviewer-visual': {
          saveUserRole('medical');
          setUserRole('medical');
          setDrawerOpen(false);
          loadDemo();
          setGeneratedImages(sampleImages);
          setSelectedImages([true, true]);
          setActiveReviewTaskId('rt_demo_visual');
          setState((prev) => ({
            ...prev,
            tabs: ['visual'],
            active: 'visual',
            visual: true,
          }));
          break;
        }
        case 'visual-editor': {
          saveUserRole('ops');
          setUserRole('ops');
          setActiveReviewTaskId(null);
          loadDemo();
          setGeneratedImages(sampleImages);
          setState((prev) => ({
            ...prev,
            tabs: ['visual'],
            active: 'visual',
            visual: true,
          }));
          setEditorTarget({ kind: 'image', index: 0 });
          setEditorSrc(sampleImages[0]);
          setDrawerOpen(true);
          break;
        }
        default:
          break;
      }

      requestAnimationFrame(() => {
        isHydratingRef.current = false;
      });
    },
    [loadSessionIntoApp]
  );

  useEffect(() => {
    const captureId = parseFigmaCaptureId();
    if (!captureId) return;
    document.body.setAttribute('data-figma-capture', captureId);
    applyFigmaCapture(captureId);
  }, [applyFigmaCapture]);

  const syncReviewTaskArtifacts = (
    revisions: CopyRevision[],
    revisionBase: string,
    status?: ReviewTask['status']
  ) => {
    if (!activeReviewTaskId) return;
    const task = getReviewTask(activeReviewTaskId);
    if (!task) return;
    if (task.contentType === 'copy') {
      propagateCopyRevisionsToSession(task.sessionId, revisions, revisionBase, {
        activeTaskId: activeReviewTaskId,
        statusForActive: status,
      });
    } else {
      upsertReviewTask({
        ...task,
        status: status ?? task.status,
        copyRevisions: revisions,
        copyRevisionBase: revisionBase,
        baseCopyText: task.baseCopyText || revisionBase,
      });
    }
    refreshReviewTasks();
  };

  const completeReviewTask = () => {
    if (!activeReviewTaskId) return;
    const task = getReviewTask(activeReviewTaskId);
    if (task) {
      const revisionBase =
        copyRevisionBase || task.copyRevisionBase || task.baseCopyText || '';
      if (task.contentType === 'copy') {
        propagateCopyRevisionsToSession(task.sessionId, copyRevisions, revisionBase, {
          activeTaskId: activeReviewTaskId,
          statusForActive: 'completed',
        });
      } else {
        upsertReviewTask({
          ...task,
          status: 'completed',
          copyRevisions,
          copyRevisionBase: revisionBase,
          completedReviewCount: isCommentableContentType(task.contentType)
            ? (task.completedReviewCount || 0) + 1
            : task.completedReviewCount,
        });
      }
    } else {
      updateTaskStatus(activeReviewTaskId, 'completed');
    }
    refreshReviewTasks();
    toast('已标记为审阅完成');
    setActiveReviewTaskId(null);
    if (isReviewerRole(userRole)) {
      setCurrentScreen('home');
    }
  };

  const saveCopyReview = (newText: string) => {
    const task = activeReviewTaskId ? getReviewTask(activeReviewTaskId) : undefined;
    const base =
      copyRevisionBase ||
      task?.copyRevisionBase ||
      task?.baseCopyText ||
      getActiveCopyBody() ||
      copies[0]?.body ||
      '';
    const revisionBase = copyRevisionBase || base;
    if (!copyRevisionBase) setCopyRevisionBase(revisionBase);
    const next = saveCopyRevisionMerged(copyRevisions, revisionBase, newText, userRole);
    setCopyRevisions(next);
    if (copies.length) {
      const matchedIndex = findCopyIndexByText(copies, revisionBase);
      const selectedIndex = selectedCopies.findIndex(Boolean);
      const targetIndex = matchedIndex >= 0 ? matchedIndex : selectedIndex >= 0 ? selectedIndex : 0;
      const updated = copies.map((copy, index) =>
        index === targetIndex ? { ...copy, body: newText } : copy
      );
      setCopies(updated);
    } else if (teamResult?.contentType === 'copy') {
      setTeamResult({ ...teamResult, after: newText });
    }
    syncReviewTaskArtifacts(next, revisionBase, 'in_progress');
    toast('文案修改已保存，运营端可查看增删记录');
  };

  const savePptOutlineReview = () => {
    if (!pptOutline) {
      toast('暂无页面脚本可保存');
      return;
    }
    touchActiveReviewTask();
    persistCurrentSession();
    toast('修改已保存，内容运营可在「页面脚本」中查看');
  };

  const handleEditorGenerate = async (params: {
    editPrompt: string;
    maskBounds: { x: number; y: number; w: number; h: number } | null;
    svg?: string;
    layers: import('@/app/components/VisualEditor').DragLayer[];
  }) => {
    const result = await api.generatePosterEdit({
      svg: params.svg,
      editPrompt: params.editPrompt,
      maskBounds: params.maskBounds,
      layers: params.layers,
      copyBody: getActiveCopyBody(),
    });
    return { dataUrl: result.dataUrl, svg: result.svg, title: result.title };
  };

  const openMaterialPicker = (
    target: 'workspace' | 'chat',
    cat = '参考知识',
    tab: 'upload' | 'cms' = 'upload'
  ) => {
    setPickerMode('manage');
    setPickerTarget(target);
    setPickerCat(cat);
    setPickerTab(tab);
    setPickerOpen(true);
  };

  const handleMaterialPicked = (
    item: PickedMaterial,
    options?: { quiet?: boolean; id?: number; deferInsight?: boolean; keepPickerOpen?: boolean; target?: 'workspace' | 'chat' }
  ) => {
    const target = options?.target ?? pickerTarget;
    const notify = (text: string) => {
      if (!options?.quiet) toast(text);
    };
    if (composerIntake) {
      const now = options?.id ?? Date.now();
      const libraryItem: LibraryItem = {
        id: now,
        cat: UNCLASSIFIED_CATEGORY,
        title: item.title,
        meta: item.meta,
        cms: item.cms,
        def: false,
        referenced: true,
        addedAt: now,
        fileName: item.fileName,
        contentType: item.contentType,
        contentText: item.contentText,
        contentUrl: item.contentUrl,
        mimeType: item.mimeType,
        validUntil: item.validUntil,
      };
      setLibrary((prev) => [libraryItem, ...prev]);
      setAttachments((prev) => {
        const pill = materialAttachmentPill(item);
        return prev.includes(pill) ? prev : [...prev, pill];
      });
      if (!options?.keepPickerOpen) setPickerOpen(false);
      notify(`已添加到暂无分类「${item.title}」`);
      return;
    }
    if (homePromoAttachRef.current) {
      if (!options?.deferInsight) homePromoAttachRef.current = false;
      const now = options?.id ?? Date.now();
      const id = item.existingId ?? now;
      const libraryItem: LibraryItem = {
        id,
        cat: item.cat,
        title: item.title,
        meta: item.meta,
        cms: item.cms,
        def: false,
        referenced: true,
        addedAt: now,
        fileName: item.fileName,
        contentType: item.contentType,
        contentText: item.contentText,
        contentUrl: item.contentUrl,
        mimeType: item.mimeType,
        validUntil: item.validUntil,
      };
      if (item.existingId === undefined) {
        setLibrary((prev) => [libraryItem, ...prev]);
      } else {
        setLibrary((prev) =>
          prev.map((entry) => (entry.id === item.existingId ? { ...entry, referenced: true } : entry))
        );
      }
      setHomePromoAttachments((prev) => (prev.some((entry) => entry.id === id) ? prev : [...prev, libraryItem]));
      if (!options?.keepPickerOpen) setPickerOpen(false);
      notify(`已添加附件「${item.title}」`);
      return;
    }
    const now = options?.id ?? Date.now();
    const fromInsightUpload = topicInsightUploadPendingRef.current && item.cat === HOT_INSIGHT_CATEGORY;
    const showInUploadQueue = target === 'workspace' && !fromInsightUpload;
    if (item.existingId !== undefined) {
      const queuedItem: LibraryItem = {
        id: item.existingId,
        cat: item.cat,
        title: item.title,
        meta: item.meta,
        cms: item.cms,
        def: false,
        referenced: true,
        addedAt: now,
        fileName: item.fileName,
        contentType: item.contentType,
        contentText: item.contentText,
        contentUrl: item.contentUrl,
        mimeType: item.mimeType,
        validUntil: item.validUntil,
      };
      setLibrary((prev) =>
        prev.map((entry) => (entry.id === item.existingId ? { ...entry, referenced: true } : entry))
      );
      const pill = materialAttachmentPill(item);
      setAttachments((prev) => [...prev.filter((entry) => entry !== pill), pill]);
      if (item.cat === 'Brief') {
        lockFlowEntry('brief');
        addTab('brief');
        setContentBrief((prev) => prev ?? emptyContentBrief());
      }
      if (showInUploadQueue) enqueueUploadingMaterial(queuedItem);
      if (showInUploadQueue && !options?.keepPickerOpen) setPickerOpen(false);
      notify(showInUploadQueue ? `正在添加「${item.title}」` : `已添加「${item.title}」到${item.cat}`);
      return;
    }
    const libraryItem: LibraryItem = {
      id: now,
      cat: item.cat,
      title: item.title,
      meta: item.meta,
      cms: item.cms,
      def: false,
      referenced: target === 'workspace' || fromInsightUpload,
      addedAt: now,
      fileName: item.fileName,
      contentType: item.contentType,
      contentText: item.contentText,
      contentUrl: item.contentUrl,
      mimeType: item.mimeType,
      validUntil: item.validUntil,
    };
    setLibrary((prev) => [libraryItem, ...prev]);
    if (showInUploadQueue) enqueueUploadingMaterial(libraryItem);
    if (showInUploadQueue && !options?.keepPickerOpen) setPickerOpen(false);
    if (item.cat === 'Brief') {
      lockFlowEntry('brief');
      addTab('brief');
      setContentBrief((prev) => prev ?? emptyContentBrief());
    }
    const pill = materialAttachmentPill(item);
    setAttachments((prev) =>
      target === 'chat'
        ? [...prev, pill]
        : options?.quiet
        ? prev.includes(pill)
          ? prev
          : [...prev, pill]
        : [...prev.filter((p) => !p.endsWith('×')), pill]
    );
    notify(
      showInUploadQueue
        ? `正在上传「${item.fileName || item.title}」`
        : target === 'chat'
          ? '附件已加入本次对话'
          : `已添加素材到「${item.cat}」`
    );
    if (openPickedMaterialInPreview) {
      setOpenPickedMaterialInPreview(false);
      setHomeAgentIntent(null);
      if (currentScreen !== 'workspace' || !currentSessionId) {
        startFromHome({ intent: 'general' }, '');
      }
      setWorkspacePreviewMaterial(libraryItem);
      setAttachments([pill]);
    }
    if (fromInsightUpload) {
      if (options?.deferInsight) return;
      topicInsightUploadPendingRef.current = false;
      const note = pendingTopicInsightNoteRef.current;
      pendingTopicInsightNoteRef.current = '';
      addMsg(
        'ai',
        `已上传热点洞察素材「${item.title}」，正在基于该素材生成话题洞察报告…`,
        'DeepSeek-V3.1'
      );
      runTopicInsightAgent(note || '基于素材生成话题洞察', { skipUserMsg: true, forceSkill: 'A' });
      return;
    }
  };

  const handleMaterialsPicked = (items: PickedMaterial[], options?: { keepPickerOpen?: boolean }) => {
    if (items.length <= 1) {
      if (items[0]) handleMaterialPicked(items[0], options);
      return;
    }
    const base = Date.now();
    items.forEach((item, index) => {
      handleMaterialPicked(item, {
        quiet: true,
        id: base + index,
        deferInsight: index < items.length - 1,
        keepPickerOpen: options?.keepPickerOpen,
      });
    });
    toast(
      composerIntake ? `已添加 ${items.length} 个文件到暂无分类` : `已添加 ${items.length} 个文件`
    );
  };

  const attachChatFiles = async (files: File[]) => {
    chatFileReads.current++;
    const rejected: string[] = [];
    try {
      for (const file of files) {
        const ext = file.name.match(/\.[^.]+$/)?.[0].toLowerCase();
        if (!file.size || !ext || !MATERIAL_FILE_ACCEPT.split(',').includes(ext)) {
          rejected.push(file.name);
          continue;
        }
        try {
          const item = await readLocalMaterial(file, '参考知识');
          if (posterSession.current !== currentSessionId) return;
          lastChatFileId.current = Math.max(Date.now(), lastChatFileId.current + 1);
          handleMaterialPicked(item, { target: 'chat', quiet: true, id: lastChatFileId.current });
        } catch {
          rejected.push(file.name);
        }
      }
      if (rejected.length && posterSession.current === currentSessionId) {
        toast(`无法添加「${rejected.join('、')}」，请检查文件格式或内容。`);
      }
    } finally {
      chatFileReads.current--;
    }
  };

  const attachPosterFiles = (files: File[]) => {
    if (!posterTaskId) { toast('请先进入海报任务。'); return; }
    posterUploads.add(files);
  };

  const uploadBriefFiles = async (files: File[]) => {
    if (!files.length) return;
    const base = Date.now();
    for (const [index, file] of files.entries()) {
      const preview = await readFileForPreview(file);
      const now = base + index;
      const title = `Brief｜${file.name}`;
      const libraryItem: LibraryItem = {
        id: now,
        cat: 'Brief',
        title,
        meta: `本地上传 · ${(file.size / 1024).toFixed(0)}KB · 已解析`,
        cms: false,
        def: false,
        referenced: true,
        addedAt: now,
        fileName: file.name,
        ...preview,
      };
      setLibrary((prev) => [libraryItem, ...prev]);
      enqueueUploadingMaterial(libraryItem);
      const pill = materialAttachmentPill({ cms: false, fileName: file.name, title });
      setAttachments((prev) => [...prev.filter((entry) => entry !== pill), pill]);
    }
    lockFlowEntry('brief');
    addTab('brief');
    setContentBrief((prev) => prev ?? emptyContentBrief());
    toast(files.length > 1 ? `正在上传 ${files.length} 个任务提案` : `正在上传「${files[0].name}」`);
  };

  const uploadTargetInterpretationFiles = async (files: File[]) => {
    for (const [index, file] of files.entries()) {
      const preview = await readFileForPreview(file);
      const now = Date.now() + index;
      const libraryItem: LibraryItem = {
        id: now,
        cat: '目标解读材料',
        title: file.name.replace(/\.[^.]+$/, '') || file.name,
        meta: `本地上传 · ${(file.size / 1024).toFixed(0)}KB · 已解析`,
        cms: false,
        def: false,
        referenced: true,
        addedAt: now,
        fileName: file.name,
        ...preview,
      };
      setLibrary((prev) => [libraryItem, ...prev.filter((entry) => entry.id !== now)]);
      enqueueUploadingMaterial(libraryItem);
      toast(`正在解析「${file.name}」`);
    }
  };

  const removeTargetInterpretationMaterial = (id: number) => {
    const uploading = uploadingMaterials.find((item) => item.id === id);
    if (uploading) {
      cancelUploadingMaterial(uploading);
      return;
    }
    setLibrary((prev) => prev.map((item) => (item.id === id ? { ...item, referenced: false } : item)));
    toast('已从目标解读材料中移除');
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const personalKbExistingItems = useMemo(
    () => library.map((item) => ({ title: item.title, brand: item.brand })),
    [library]
  );
  const morePptTemplates = useMemo(() => catalogPptTemplates(), []);
  const citedLiteratureItemIds = useMemo(
    () => (pptOutline ? [...citedLibraryItemIds(library, pptOutline)] : []),
    [library, pptOutline]
  );
  const recommendedPptTemplates = useMemo(
    () =>
      recommendPptTemplates(
        `${pptOutline?.title || ''} ${pptOutline?.audience || ''} ${pptOutline?.scenario || ''} ${inputValue}`
      ),
    [inputValue, pptOutline]
  );
  const allPptTemplates = useMemo(() => {
    const map = new Map<string, PptBuiltinTemplate>();
    for (const item of [BLANK_PPT_TEMPLATE, ...recommendedPptTemplates, ...morePptTemplates]) {
      map.set(item.id, item);
    }
    return [...map.values()];
  }, [morePptTemplates, recommendedPptTemplates]);
  const pptTemplateOptions = useMemo<PptBuiltinTemplate[]>(() => {
    const extra = allPptTemplates.find((item) => item.id === selectedPptTemplateId);
    if (extra && !recommendedPptTemplates.some((item) => item.id === extra.id)) {
      return [...recommendedPptTemplates, extra];
    }
    return recommendedPptTemplates;
  }, [allPptTemplates, recommendedPptTemplates, selectedPptTemplateId]);

  const recommendedImageTemplates = useMemo(
    () =>
      recommendImageTemplates(
        `${longImageOutline?.title || ''} ${
          longImageOutline?.chapters.flatMap((chapter) => chapter.pages.map((page) => page.title)).join(' ') || ''
        } ${inputValue}`
      ),
    [inputValue, longImageOutline]
  );
  const moreImageTemplates = useMemo(() => catalogImageTemplates(), []);
  const longImageTemplateOptions = useMemo(() => {
    const extra = moreImageTemplates.find((item) => item.id === selectedLongImageTemplateId);
    if (extra && !recommendedImageTemplates.some((item) => item.id === extra.id)) {
      return [...recommendedImageTemplates, extra];
    }
    return recommendedImageTemplates;
  }, [moreImageTemplates, recommendedImageTemplates, selectedLongImageTemplateId]);

  useEffect(() => {
    if (!selectedPptTemplateId) {
      setSelectedPptTemplateId(BLANK_PPT_TEMPLATE.id);
      return;
    }
    if (!allPptTemplates.some((template) => template.id === selectedPptTemplateId)) {
      setSelectedPptTemplateId(BLANK_PPT_TEMPLATE.id);
    }
  }, [allPptTemplates, selectedPptTemplateId]);

  const pptOutlineChangeSummary = useMemo(() => {
    if (!pptOutline || !pptResult?.slides?.length) {
      return {
        hasExistingPpt: Boolean(pptResult?.slides?.length),
        hasChanges: false,
        changedCount: 0,
        templateChanged: false,
      };
    }
    if (!pptOutlineGenSnapshot) {
      return {
        hasExistingPpt: true,
        hasChanges: false,
        changedCount: 0,
        templateChanged: false,
      };
    }
    const diff = diffOutlineAgainstSnapshot(pptOutline, pptOutlineGenSnapshot);
    const templateChanged =
      (pptOutlineGenSnapshot.templateId ?? null) !== (selectedPptTemplateId ?? null);
    return {
      hasExistingPpt: true,
      hasChanges: diff.hasChanges,
      changedCount: diff.changedCount,
      templateChanged,
    };
  }, [pptOutline, pptOutlineGenSnapshot, pptResult?.slides?.length, selectedPptTemplateId]);

  useEffect(() => {
    if (!pptResult?.slides?.length || !pptOutline || pptOutlineGenSnapshot) return;
    setPptOutlineGenSnapshot(captureOutlineGenSnapshot(pptOutline, selectedPptTemplateId));
  }, [pptResult?.slides?.length, pptOutline, pptOutlineGenSnapshot, selectedPptTemplateId]);

  const libSelectedCount = libSelectedIds.length;
  const startChatWithSelectedMaterials = () => {
    const items = library.filter((x) => libSelectedIds.includes(x.id));
    if (!items.length) return;
    setLibSelectedIds([]);
    setComposerIntake(false);
    setComposerScene(null);
    setComposerFormat(null);
    setPreviewChatSwapped(false);
    setComposerEntry(false);
    setPreviewPanelOpen(true);
    setCurrentScreen('workspace');
    reset('', { intent: 'general' }, { attachedMaterials: items });
    toast(`已创建新对话，带入 ${items.length} 项素材`);
  };

  const activeReviewTask = activeReviewTaskId ? getReviewTask(activeReviewTaskId) : undefined;
  const reviewFocusMode = Boolean(activeReviewTaskId && isReviewerRole(userRole));
  const isPptDeckReview = activeReviewTask?.contentType === 'ppt' && !isPptOutlineReviewTask(activeReviewTask);
  const reviewerAllowedTabs =
    reviewFocusMode && activeReviewTask
      ? reviewerTabsForContentType(
          activeReviewTask.contentType,
          {
            pptOutline,
            pptVersions,
            pptResult,
            videoVersions,
          },
          activeReviewTask.contentItemId
        )
      : null;
  const reviewPptSlides =
    pptResult?.slides ||
    pptVersions.find((version) => version.id === selectedPptVersionId)?.slides ||
    pptVersions[0]?.slides ||
    [];
  const creatorCommentContentType: TeamContentType =
    state.active === 'visual' ? 'visual' : state.active === 'rich-text' ? 'rich-text' : 'ppt';
  const creatorCommentReviewTasks = reviewTasks.filter(
    (task) =>
      task.sessionId === currentSessionId && isCommentableContentType(task.contentType)
  );
  const hasCompletedContentReview = creatorCommentReviewTasks.some(
    (task) => task.status === 'completed' || (task.completedReviewCount || 0) > 0
  );
  const creatorContextComments = creatorCommentReviewTasks
    .filter((task) => task.contentType === creatorCommentContentType)
    .flatMap((task) =>
      (task.pptComments || []).map((comment) => ({
        taskId: task.id,
        reviewerName: task.assigneeName,
        reviewerDept: ROLE_PROFILES[task.assigneeRole].dept,
        comment,
      }))
    )
    .sort((a, b) => a.comment.createdAt - b.comment.createdAt);
  const creatorVisibleComments =
    creatorCommentContentType === 'ppt'
      ? creatorContextComments.filter(({ comment }) => comment.pageIndex === creatorPptPageIndex)
      : creatorContextComments;
  const creatorPptComments = creatorCommentReviewTasks
    .filter((task) => task.contentType === 'ppt')
    .flatMap((task) =>
      (task.pptComments || []).map((comment) => ({
        taskId: task.id,
        reviewerName: task.assigneeName,
        reviewerDept: ROLE_PROFILES[task.assigneeRole].dept,
        comment,
      }))
    )
    .sort((a, b) => a.comment.createdAt - b.comment.createdAt);
  const pptModificationTasks = useMemo(
    () => modificationTasks.filter(isPptDesignModificationTask),
    [modificationTasks]
  );
  const currentPageModificationTasks = useMemo(
    () => pptModificationTasks.filter((task) => task.pageIndex === creatorPptPageIndex),
    [pptModificationTasks, creatorPptPageIndex]
  );
  const visualModificationTasks = useMemo(
    () =>
      modificationTasks.filter(
        (task) =>
          isVisualModificationTask(task) &&
          (!previewedImageAssetKey || task.assetKey === previewedImageAssetKey)
      ),
    [modificationTasks, previewedImageAssetKey]
  );
  const posterPlanBWorkspace =
    flowEntry === 'posterPlanB' || entryContext?.source === 'poster-plan-b';
  const showingVisualTasks =
    state.active === 'visual' && (Boolean(previewedImageAssetKey) || Boolean(longImageOutline));
  const contextModificationTasks = showingVisualTasks
    ? visualModificationTasks
    : currentPageModificationTasks;
  const filteredModificationTasks = useMemo(() => {
    const list =
      modificationTaskFilter === 'all'
        ? contextModificationTasks
        : contextModificationTasks.filter((task) => task.status === modificationTaskFilter);
    return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [contextModificationTasks, modificationTaskFilter]);
  const runningModificationTaskCount = (showingVisualTasks ? visualModificationTasks : pptModificationTasks).filter(
    (task) => task.status === 'running'
  ).length;
  const hasGeneratedPpt =
    Boolean(pptResult?.slides?.length) || pptVersions.some((version) => version.slides?.length);
  const showVersionTasksTab =
    !posterPlanBWorkspace && (hasGeneratedPpt || showingVisualTasks);
  const activeRightTab =
    (creatorRightTab === 'tasks' && !showVersionTasksTab) ||
    (creatorRightTab === 'comments' && !hasCompletedContentReview) ? 'ai' : creatorRightTab;

  useEffect(() => {
    if (creatorRightTab !== activeRightTab) setCreatorRightTab(activeRightTab);
  }, [activeRightTab, creatorRightTab]);

  useEffect(() => {
    if (!composePlusMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (composePlusMenuRef.current?.contains(target)) return;
      setComposePlusMenuOpen(false);
      setPosterSkillMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setComposePlusMenuOpen(false);
        setPosterSkillMenuOpen(false);
        }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [composePlusMenuOpen]);

  const openModificationTaskDetail = useCallback(
    (task: ModificationTask) => {
      setWorkspaceElementSel(null);
      setState((prev) => applyTabForModificationTarget(prev, task.targetTab));
      if (task.targetTab === 'visual' && task.imageSnapshot) {
        const assetKey = (task.assetKey as VisualAssetKey) || 'kv';
        openMockImageInPreview(task.imageSnapshot, task.targetLabel, assetKey);
      } else {
        setWorkspacePreviewMaterial(null);
        if (task.pageIndex != null) {
          setCreatorPptPageIndex(task.pageIndex);
        }
      }
      setCreatorRightTab('tasks');
      toast(`已定位到「${task.targetLabel}」`);
    },
    [toast]
  );

  const cancelModificationTask = useCallback((taskId: string) => {
    setModificationTasks((prev) =>
      prev.map((task) =>
        task.id === taskId && task.status === 'running'
          ? {
              ...task,
              status: 'cancelled',
              resultSummary: '任务已取消，未继续写入产出物。',
              updatedAt: Date.now(),
            }
          : task
      )
    );
    toast('任务已取消');
  }, [toast]);

  const restartModificationTask = useCallback((taskId: string) => {
    setModificationTasks((prev) =>
      prev.map((task) =>
        task.id === taskId && task.status === 'cancelled'
          ? {
              ...task,
              status: 'running',
              resultSummary: '任务已重新启动，AI 正在按原 prompt 继续修改…',
              updatedAt: Date.now(),
            }
          : task
      )
    );
    toast('任务已重新运转');
  }, [toast]);

  const restorePageVersionFromTask = useCallback(
    (task: ModificationTask) => {
      if (task.pageIndex == null || !task.slideSnapshot) {
        toast('该版本没有可回溯的页面快照');
        return;
      }
      const pageIndex = task.pageIndex;
      const snapshot: PptSlide = {
        ...task.slideSnapshot,
        page: task.slideSnapshot.page || pageIndex + 1,
        bullets: [...(task.slideSnapshot.bullets || [])],
      };

      setPptResult((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          slides: prev.slides.map((slide, index) =>
            index === pageIndex ? { ...snapshot, page: slide.page || pageIndex + 1 } : slide
          ),
        };
      });
      setPptVersions((prev) =>
        prev.map((version) => {
          if (selectedPptVersionId && version.id !== selectedPptVersionId) return version;
          return {
            ...version,
            slides: version.slides.map((slide, index) =>
              index === pageIndex ? { ...snapshot, page: slide.page || pageIndex + 1 } : slide
            ),
          };
        })
      );

      setModificationTasks((prev) => {
        if (!prev.some((item) => item.id === task.id)) return prev;
        // 目标快照写入「当前」后，该任务及之后的历史节点一并清除
        return prunePageTasksThrough(prev, pageIndex, task.id).next;
      });

      setCreatorPptPageIndex(pageIndex);
      setPptPageVersionEpoch((value) => value + 1);
      setWorkspaceElementSel(null);
      setCreatorRightTab('tasks');
      toast('已回溯到该版本');
    },
    [selectedPptVersionId, toast]
  );

  const restoreImageVersionFromTask = useCallback(
    (task: ModificationTask) => {
      if (!task.imageSnapshot || !task.assetKey) {
        toast('该版本没有可回溯的图片快照');
        return;
      }
      const assetKey = task.assetKey as VisualAssetKey;
      const snapshot = task.imageSnapshot;
      const title = task.assetKey === 'poster' ? MOCK_POSTER_VERSIONS.current.title : MOCK_KV_VERSIONS.current.title;
      setModificationTasks((prev) => {
        if (!prev.some((item) => item.id === task.id)) return prev;
        return pruneAssetTasksThrough(prev, assetKey, task.id).next;
      });
      openMockImageInPreview(snapshot, title, assetKey);
      setCreatorRightTab('tasks');
      toast('已回溯到该版本');
    },
    [toast]
  );

  const confirmRollbackModificationTask = useCallback(() => {
    const target = rollbackConfirm;
    if (!target || (!target.slideSnapshot && !target.imageSnapshot)) {
      setRollbackConfirm(null);
      if (target && !target.slideSnapshot && !target.imageSnapshot) {
        toast('该任务没有可回溯的版本快照');
      }
      return;
    }
    if (target.imageSnapshot) {
      restoreImageVersionFromTask(target);
    } else {
      restorePageVersionFromTask(target);
      setWorkspacePreviewMaterial(null);
      setState((prev) => applyTabForModificationTarget(prev, target.targetTab));
    }
    setWorkspaceElementSel(null);
    setCreatorRightTab('tasks');
    setRollbackConfirm(null);
  }, [restoreImageVersionFromTask, restorePageVersionFromTask, rollbackConfirm, toast]);

  const insertChatImageIntoCurrentPpt = useCallback(
    (imageUrl: string) => {
      if (!imageUrl) return;
      const sourceSlides =
        pptResult?.slides?.length
          ? pptResult.slides
          : pptVersions.find((version) => version.id === selectedPptVersionId)?.slides ||
            pptVersions[0]?.slides ||
            [];
      if (!sourceSlides.length) {
        toast('请先生成 PPT，再将图片插入页面');
        return;
      }
      const pageIndex = Math.min(creatorPptPageIndex, sourceSlides.length - 1);
      const nextSlides = sourceSlides.map((slide, index) =>
        index === pageIndex ? insertCenteredImageIntoSlide(slide, imageUrl) : slide
      );
      setPptResult((prev) => ({ title: prev?.title, slides: nextSlides }));
      setPptVersions((prev) =>
        prev.map((version) => {
          if (selectedPptVersionId && version.id !== selectedPptVersionId) return version;
          if (!version.slides?.length) return version;
          return { ...version, slides: nextSlides };
        })
      );
      setState((prev) => ({
        ...prev,
        tabs: prev.tabs.includes('ppt-design') ? prev.tabs : [...prev.tabs, 'ppt-design'],
        active: 'ppt-design',
        pptDesign: true,
      }));
      setPptPageVersionEpoch((n) => n + 1);
      toast(`已将图片插入第 ${pageIndex + 1} 页中心`);
    },
    [creatorPptPageIndex, pptResult, pptVersions, selectedPptVersionId, toast]
  );

  const handleSpeakerNotesChange = useCallback(
    (pageIndex: number, notes: string) => {
      setPptResult((prev) => {
        if (!prev) return prev;
        const slides = prev.slides.map((slide, index) =>
          index === pageIndex ? { ...slide, speakerNotes: notes } : slide
        );
        return { ...prev, slides };
      });
      setPptVersions((prev) =>
        prev.map((version) => {
          if (selectedPptVersionId && version.id !== selectedPptVersionId) return version;
          return {
            ...version,
            slides: version.slides.map((slide, index) =>
              index === pageIndex ? { ...slide, speakerNotes: notes } : slide
            ),
          };
        })
      );
    },
    [selectedPptVersionId]
  );

  const handleCreatorPptPageChange = useCallback((index: number) => {
    setCreatorPptPageIndex(index);
    setWorkspaceElementSel(null);
  }, []);

  const handleReorderCreatorPptSlides = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (!pptResult || fromIndex === toIndex) return;
      const slides = pptResult.slides;
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= slides.length ||
        toIndex >= slides.length
      ) {
        return;
      }

      const remapIndex = (oldIndex: number) => {
        if (oldIndex === fromIndex) return toIndex;
        if (fromIndex < toIndex) {
          if (oldIndex > fromIndex && oldIndex <= toIndex) return oldIndex - 1;
        } else if (oldIndex >= toIndex && oldIndex < fromIndex) {
          return oldIndex + 1;
        }
        return oldIndex;
      };

      const nextSlides = [...slides];
      const [moved] = nextSlides.splice(fromIndex, 1);
      nextSlides.splice(toIndex, 0, moved);
      const renumbered = nextSlides.map((slide, index) => ({
        ...slide,
        page: index + 1,
      }));

      setPptResult((prev) => (prev ? { ...prev, slides: renumbered } : prev));
      setPptVersions((prev) =>
        prev.map((version) =>
          version.id === selectedPptVersionId || (!selectedPptVersionId && version.id === prev[0]?.id)
            ? { ...version, slides: renumbered, coverDataUrl: renumbered[0]?.imageUrl || version.coverDataUrl }
            : version
        )
      );
      setCreatorPptPageIndex((prev) => remapIndex(prev));
      setWorkspaceElementSel((prev) =>
        prev ? { ...prev, slideIndex: remapIndex(prev.slideIndex) } : prev
      );
      setModificationTasks((prev) =>
        prev.map((task) => {
          if (task.targetTab !== 'ppt-design' || task.pageIndex == null) return task;
          const nextPage = remapIndex(task.pageIndex);
          if (nextPage === task.pageIndex) return task;
          return {
            ...task,
            pageIndex: nextPage,
            targetLabel: `PPT 设计 · 第 ${nextPage + 1} 页`,
            updatedAt: Date.now(),
          };
        })
      );

      const nextReviewTasks = loadReviewTasks().map((task) => {
        if (task.sessionId !== currentSessionId || task.contentType !== 'ppt' || !task.pptComments?.length) {
          return task;
        }
        return {
          ...task,
          pptComments: task.pptComments.map((comment) => ({
            ...comment,
            pageIndex: remapIndex(comment.pageIndex),
          })),
          updatedAt: Date.now(),
        };
      });
      saveReviewTasks(nextReviewTasks);
      setReviewTasks(nextReviewTasks);
      toast(`已调整页面顺序：第 ${fromIndex + 1} 页 → 第 ${toIndex + 1} 页`);
    },
    [pptResult, selectedPptVersionId, currentSessionId, toast]
  );

  const handleAddCreatorPptSlide = useCallback((afterIndex: number, incoming?: PptSlide[]) => {
    if (!pptResult) return;
    const insertIndex = Math.max(0, Math.min(afterIndex + 1, pptResult.slides.length));
    const added = incoming?.length
      ? incoming.map((slide, offset) => ({ ...slide, page: insertIndex + 1 + offset }))
      : [createBlankPptSlide(insertIndex + 1)];
    const count = added.length;
    const nextSlides = [
      ...pptResult.slides.slice(0, insertIndex),
      ...added,
      ...pptResult.slides.slice(insertIndex),
    ].map((slide, index) => ({ ...slide, page: index + 1 }));

    const remapIndex = (oldIndex: number) => (oldIndex >= insertIndex ? oldIndex + count : oldIndex);

    setPptResult((prev) => (prev ? { ...prev, slides: nextSlides } : prev));
    setPptVersions((prev) =>
      prev.map((version) =>
        version.id === selectedPptVersionId || (!selectedPptVersionId && version.id === prev[0]?.id)
          ? { ...version, slides: nextSlides, coverDataUrl: nextSlides[0]?.imageUrl || version.coverDataUrl }
          : version
      )
    );
    setCreatorPptPageIndex(insertIndex);
    setWorkspaceElementSel((prev) =>
      prev ? { ...prev, slideIndex: remapIndex(prev.slideIndex) } : prev
    );
    setModificationTasks((prev) =>
      prev.map((task) => {
        if (task.targetTab !== 'ppt-design' || task.pageIndex == null) return task;
        const nextPage = remapIndex(task.pageIndex);
        if (nextPage === task.pageIndex) return task;
        return {
          ...task,
          pageIndex: nextPage,
          targetLabel: `PPT 设计 · 第 ${nextPage + 1} 页`,
          updatedAt: Date.now(),
        };
      })
    );
    const nextReviewTasks = loadReviewTasks().map((task) => {
      if (task.sessionId !== currentSessionId || task.contentType !== 'ppt' || !task.pptComments?.length) {
        return task;
      }
      return {
        ...task,
        pptComments: task.pptComments.map((comment) => ({
          ...comment,
          pageIndex: remapIndex(comment.pageIndex),
        })),
        updatedAt: Date.now(),
      };
    });
    saveReviewTasks(nextReviewTasks);
    setReviewTasks(nextReviewTasks);
    toast(incoming?.length ? `已插入 ${count} 张常用幻灯` : '已添加空白页');
  }, [pptResult, selectedPptVersionId, currentSessionId, toast]);

  const handleDeleteCreatorPptSlide = useCallback(
    (deleteIndex: number) => {
      if (!pptResult) return;
      const slides = pptResult.slides;
      if (slides.length <= 1) {
        toast('至少保留一页');
        return;
      }
      if (deleteIndex < 0 || deleteIndex >= slides.length) return;

      const remapIndex = (oldIndex: number) =>
        oldIndex > deleteIndex ? oldIndex - 1 : oldIndex;

      const nextSlides = slides
        .filter((_, index) => index !== deleteIndex)
        .map((slide, index) => ({ ...slide, page: index + 1 }));

      setPptResult((prev) => (prev ? { ...prev, slides: nextSlides } : prev));
      setPptVersions((prev) =>
        prev.map((version) =>
          version.id === selectedPptVersionId || (!selectedPptVersionId && version.id === prev[0]?.id)
            ? { ...version, slides: nextSlides, coverDataUrl: nextSlides[0]?.imageUrl || version.coverDataUrl }
            : version
        )
      );
      setCreatorPptPageIndex((prev) => {
        if (prev > deleteIndex) return prev - 1;
        if (prev === deleteIndex) return Math.min(deleteIndex, nextSlides.length - 1);
        return prev;
      });
      setWorkspaceElementSel((prev) => {
        if (!prev) return prev;
        if (prev.slideIndex === deleteIndex) return null;
        return { ...prev, slideIndex: remapIndex(prev.slideIndex) };
      });
      setModificationTasks((prev) =>
        prev.flatMap((task) => {
          if (task.targetTab !== 'ppt-design' || task.pageIndex == null) return [task];
          if (task.pageIndex === deleteIndex) return [];
          if (task.pageIndex < deleteIndex) return [task];
          const nextPage = task.pageIndex - 1;
          return [
            {
              ...task,
              pageIndex: nextPage,
              targetLabel: `PPT 设计 · 第 ${nextPage + 1} 页`,
              updatedAt: Date.now(),
            },
          ];
        })
      );

      const nextReviewTasks = loadReviewTasks().map((task) => {
        if (task.sessionId !== currentSessionId || task.contentType !== 'ppt' || !task.pptComments?.length) {
          return task;
        }
        return {
          ...task,
          pptComments: task.pptComments
            .filter((comment) => comment.pageIndex !== deleteIndex)
            .map((comment) => ({
              ...comment,
              pageIndex: remapIndex(comment.pageIndex),
            })),
          updatedAt: Date.now(),
        };
      });
      saveReviewTasks(nextReviewTasks);
      setReviewTasks(nextReviewTasks);
      toast(`已删除第 ${deleteIndex + 1} 页`);
    },
    [pptResult, selectedPptVersionId, currentSessionId, toast]
  );

  const handleWorkspaceElementSelect = useCallback((selection: SelectableSvgSelection | null, slideIndex: number) => {
    if (!selection) {
      setWorkspaceElementSel(null);
      return;
    }
    setWorkspaceElementSel((prev) => {
      if (prev?.elementId === selection.id && prev.slideIndex === slideIndex) {
        return null;
      }
      return {
        slideIndex,
        elementId: selection.id,
        label: selection.label,
        isText: selection.isText,
        svgMarkup: selection.svgMarkup,
      };
    });
    setCreatorRightTab('ai');
  }, []);

  const applyWorkspaceElementAi = useCallback(
    async (promptText: string, scope: 'page' | 'global' = 'page') => {
      if (!workspaceElementSel || !promptText.trim()) return;
      const editLongImage = Boolean(longImageOutline) && state.active === 'visual';
      if (!editLongImage && !pptResult) return;
      const prompt = promptText.trim();
      const target = workspaceElementSel;
      const markup = target.svgMarkup.trim();
      if (!markup) {
        toast('当前页面无法解析为可编辑 SVG');
        return;
      }
      addMsg('user', formatScopedUserPrompt(prompt), selectedModel);
      setInputValue('');
      setSelectedPrompt('');
      setWorkspaceElementBusy(true);
      try {
        await new Promise((r) => setTimeout(r, 480));
        const primary = applyElementAiToSvg(markup, target.elementId, prompt);
        if (!primary) {
          addMsg('ai', '未能修改选中元素，请重新点选后再试。', selectedModel);
          toast('未能修改选中元素，请重新选择后再试');
          return;
        }

        if (editLongImage) {
          const nextUrl = svgToDataUrl(primary.svg);
          setGeneratedImages((prev) => prev.map((img, i) => (i === 0 ? nextUrl : img)));
          setWorkspacePreviewMaterial((prev) =>
            prev?.cat === '生成图片' ? { ...prev, contentUrl: nextUrl } : prev
          );
          const now = Date.now();
          setModificationTasks((prev) => [
            {
              id: `mod-task-live-${now}`,
              prompt,
              status: 'completed',
              targetTab: 'visual',
              pageIndex: 0,
              targetLabel: `长图 · ${target.label}`,
              resultSummary: primary.summary,
              imageSnapshot: nextUrl,
              createdAt: now,
              updatedAt: now,
            },
            ...prev,
          ]);
          setWorkspaceElementSel((prev) =>
            prev
              ? {
                  ...prev,
                  label: primary.elementLabel,
                  svgMarkup: primary.svg,
                }
              : prev
          );
          addMsg(
            'ai',
            `已按指令修改长图「${primary.elementLabel}」。<br>${primary.summary}`,
            selectedModel
          );
          toast(primary.summary);
          return;
        }

        if (!pptResult) return;
        let changedPages = 1;
        const slides = pptResult.slides.map((item, index) => {
          if (index === target.slideIndex) {
            return {
              ...item,
              svg: primary.svg,
              imageUrl: undefined,
            };
          }
          if (scope !== 'global') return item;
          const slideSvg = (item.svg || item.imageUrl || '').trim();
          if (!slideSvg || slideSvg.startsWith('data:')) return item;
          const updated = applyElementAiToSvg(slideSvg, target.elementId, prompt);
          if (!updated) return item;
          changedPages += 1;
          return {
            ...item,
            svg: updated.svg,
            imageUrl: undefined,
          };
        });

        setPptResult({ ...pptResult, slides });
        if (selectedPptVersionId) {
          setPptVersions((prev) =>
            prev.map((version) =>
              version.id === selectedPptVersionId ? { ...version, slides } : version
            )
          );
        }
        const now = Date.now();
        const scopeSummary =
          scope === 'global'
            ? `全局 · 共 ${changedPages} 页`
            : `单页 · 第 ${target.slideIndex + 1} 页`;
        setModificationTasks((prev) => [
          {
            id: `mod-task-live-${now}`,
            prompt,
            status: 'completed',
            targetTab: 'ppt-design',
            pageIndex: target.slideIndex,
            targetLabel: `PPT 设计 · ${scopeSummary} · ${target.label}`,
            resultSummary: primary.summary,
            slideSnapshot: slides[target.slideIndex],
            createdAt: now,
            updatedAt: now,
          },
          ...prev,
        ]);
        setWorkspaceElementSel((prev) =>
          prev
            ? {
                ...prev,
                label: primary.elementLabel,
                svgMarkup: primary.svg,
              }
            : prev
        );
        addMsg(
          'ai',
          scope === 'global'
            ? `已按【全局】指令修改「${primary.elementLabel}」，覆盖 ${changedPages} 页。<br>${primary.summary}`
            : `已按【单页】指令修改「${primary.elementLabel}」。<br>${primary.summary}`,
          selectedModel
        );
        toast(primary.summary);
      } finally {
        setWorkspaceElementBusy(false);
      }
    },
    [
      workspaceElementSel,
      pptResult,
      selectedPptVersionId,
      selectedModel,
      toast,
      formatScopedUserPrompt,
      longImageOutline,
      state.active,
    ]
  );

  const activeProjectName = useMemo(() => {
    if (!activeProjectId) return null;
    return loadAllProjects().find((p) => p.id === activeProjectId)?.name ?? null;
  }, [activeProjectId, sessions]);
  const homeTaskSessions = useMemo(() => {
    const query = sessionSearch.trim().toLowerCase();
    return sessions.filter((session) => {
      if (activeProjectId && session.projectId !== activeProjectId) return false;
      if (!query) return true;
      return `${session.title} ${deriveSessionSubtitle(session)} ${sessionEntryLabel(session)}`.toLowerCase().includes(query);
    });
  }, [sessions, activeProjectId, sessionSearch]);
  const homeCollectTasks = useMemo(() => {
    const query = sessionSearch.trim().toLowerCase();
    const source =
      userRole === 'medical' || userRole === 'marketing'
        ? reviewTasks.filter((task) => task.assigneeRole === userRole)
        : reviewTasks;
    return source.filter((task) => {
      if (activeProjectId) {
        const session = sessions.find((item) => item.id === task.sessionId);
        if (session && session.projectId !== activeProjectId) return false;
      }
      if (!query) return true;
      const linked = sessions.find((item) => item.id === task.sessionId);
      const hay = [
        task.title,
        TEAM_CONTENT_LABELS[task.contentType],
        ROLE_PROFILES[task.assigneeRole].dept,
        task.assigneeName,
        collectTaskStatusLabel(task.status),
        linked ? sessionEntryLabel(linked) : '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(query);
    });
  }, [userRole, reviewTasks, sessions, activeProjectId, sessionSearch]);
  const composerFlowSteps =
    composerScene && composerFormat ? composerConfirmedSteps(composerScene, composerFormat) : null;
  const seriesPosterWorkspace =
    entryContext?.source === 'poster-plan-b' || flowEntry === 'posterPlanB';
  const meetingWorkspace =
    entryContext?.source === 'poster' || flowEntry === 'conferencePoster';
  const productListWorkspace = seriesPosterWorkspace || meetingWorkspace;
  const videoProjectWorkspace = entryContext?.source === 'more';
  const posterStudioWorkspace = entryContext?.source === 'insight';
  const contextListTitle = meetingWorkspace
    ? '场次列表'
    : seriesPosterWorkspace
      ? '产物列表'
      : videoProjectWorkspace
        ? '项目素材'
        : posterStudioWorkspace
          ? '任务摘要'
          : '引用素材';
  const hideWorkspaceContextPanel = false;
  const workspaceTwoPane = hideWorkspaceContextPanel;
  const workspaceContextOpen = contextPanelOpen && !workspaceTwoPane;
  const showWorkspaceSplit = currentScreen === 'workspace' && !reviewFocusMode && chatPanelOpen && previewPanelOpen;
  const showContextResize = currentScreen === 'workspace' && !reviewFocusMode && workspaceContextOpen;
  const compactContextAvailable = reviewFocusMode || !workspaceTwoPane;
  const compactChatAvailable = !reviewFocusMode || !!(activeReviewTask && isCommentableContentType(activeReviewTask.contentType));
  const workspaceLibrary = currentSessionId === STORYLINE_DEMO_SESSION_ID
    ? library.filter((item) => item.id === STORYLINE_DEMO_MATERIAL_ID || item.id === STORYLINE_DEMO_PROJECT_MATERIAL_ID)
        .map((item) => ({ ...item, referenced: true }))
    : library;
  const compactDefault = reviewFocusMode ? 'context' : previewPanelOpen ? 'preview' : 'chat';
  const visibleCompactPane = (compactPane === 'context' && !compactContextAvailable) || (compactPane === 'chat' && !compactChatAvailable)
    ? 'preview' : compactPane ?? compactDefault;
  useEffect(() => setCompactPane(null), [currentScreen, currentSessionId, reviewFocusMode]);
  function chooseCompactPane(pane: 'context' | 'preview' | 'chat') {
    setCompactPane(pane);
    if (pane === 'context') setContextPanelOpen(true);
    if (pane === 'preview') setPreviewPanelOpen(true);
    if (pane === 'chat') setChatPanelOpen(true);
  }

  useEffect(() => {
    const root = workspaceRef.current;
    if (!root) return;
    if (contextPanelWidth == null && chatPanelWidth == null && (!previewPanelOpen || !chatPanelOpen)) {
      root.style.gridTemplateColumns = '';
    }
  }, [previewPanelOpen, chatPanelOpen, contextPanelWidth, chatPanelWidth]);
  const swapPreviewAndChat = () => {
    if (chatPanelWidth == null) {
      const chat = workspaceRef.current?.querySelector(':scope > .wpanel.chat');
      if (chat instanceof HTMLElement) setChatPanelWidth(Math.round(chat.getBoundingClientRect().width));
    }
    setPreviewChatSwapped((prev) => !prev);
  };
  const showGlobalHeader = currentScreen === 'home' || currentScreen === 'workspace';

  if (!signedIn) {
    return (
      <div className="relative min-h-screen overflow-hidden">
        <LoginScreen onLogin={handleLogin} />
      </div>
    );
  }

  return (
    <div
      className={`relative min-h-screen overflow-hidden${
        currentScreen === 'workspace'
          ? ' workbench-open'
          : currentScreen === 'home'
            ? ' home-promo-shell'
            : ''
      }`}
    >
      {posterDialog && <PosterConnection config={posterConfig} model={posterModel} home={currentScreen==='home'}
        billing={posterDialog==='billing'} offline={posterDialog==='offline'} onOffline={disconnectPoster}
        onClose={()=>setPosterDialog(null)} onChange={status=>{
          posterOffline.current = false;
          setPosterConfig(status);
          if (posterDialog==='offline') setPosterDialog('connect');
        }}
        onDone={()=>{
          setPosterDialog(null);
          if (currentScreen==='home') newTask('', 'visual','insight',{entryLabel:'海报'});
          else toast('已连接千问对话和图像模型。');
        }} />}
      {showGlobalHeader && (
        <header className="app-global-header relative z-30">
          <div className="app-global-header-left animate-fade-up">
            <BrandLogo onClick={goToHome} />
          </div>
          {currentScreen === 'workspace' && reviewFocusMode && activeReviewTask && (
            <div className="reviewer-header-task">
              <span className="truncate" title={activeReviewTask.title}>{activeReviewTask.title}</span>
              {!isPptDeckReview && (
                <button data-action="primary" type="button" className="btn primary" onClick={completeReviewTask}>
                  <Check className="h-4 w-4" aria-hidden />
                  完成审阅任务
                </button>
              )}
            </div>
          )}
          <div className="app-global-header-right animate-fade-up [animation-delay:120ms]">
            {currentScreen === 'home' && !isReviewerRole(userRole) && (
              <LanguageToggle />
            )}
            <RoleSwitcher role={userRole} onChange={handleRoleChange} />
            <UserAccountMenu
              role={userRole}
              onLogout={confirmLogout}
              canOpenAdmin={userRole === 'ops'}
              onOpenAdmin={() => {
                if (userRole !== 'ops') {
                  toast('仅内容运营可访问后台管理');
                  return;
                }
                toast('已进入品牌素材库后台管理');
                setCurrentScreen('assets');
              }}
            />
          </div>
        </header>
      )}

      {/* Home Screen */}
      <section className={`screen home-screen${currentScreen === 'home' ? ' active is-promo' : ''}`}>
        <div
          className={cn(
            'app-screen-body relative z-10 min-h-0 pb-6 pl-0 pr-6 lg:pr-8',
            isReviewerRole(userRole) ? 'is-reviewer' : ''
          )}
        >
            <main className="relative min-h-0 min-w-0 flex-1">
              {isReviewerRole(userRole) ? (
                <div className="px-2 pt-2">
                  <ReviewerHome
                    tasks={homeCollectTasks}
                    generateSessions={homeTaskSessions}
                    deptLabel={ROLE_PROFILES[userRole].dept}
                    onOpenTask={openReviewTask}
                    onOpenSession={openSession}
                  />
                </div>
              ) : (
                <div className="home-task-dashboard home-promo-dashboard relative mx-0 h-full w-full max-w-none overflow-y-auto px-0 pt-0 pb-8">
                  {activeProjectName && (
                    <div className="relative z-10 mb-4 animate-fade-up">
                      <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-glass px-3 py-1.5 text-xs text-muted-foreground shadow-soft">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                        </svg>
                        <span>新建对话将归入项目「{activeProjectName}」</span>
                        <button data-pearl-action type="button" className="font-medium text-primary hover:underline" onClick={() => setActiveProjectId(null)}>
                          取消
                        </button>
                      </div>
                    </div>
                  )}

                  <HomePromoLayout
                    homeInput={homePromoDraft}
                    onHomeInputChange={setHomePromoDraft}
                    userName={ACCOUNT_PROFILES[userRole].name}
                    onAddAttachment={() => {
                      homePromoFileInputRef.current?.click();
                    }}
                    attachments={homePromoAttachments.map((item) => ({ id: item.id, title: item.title }))}
                    onRemoveAttachment={(id) =>
                      setHomePromoAttachments((prev) => prev.filter((item) => item.id !== id))
                    }
                    onStartFromInput={requestHomeComposer}
                    onOpenBrandKb={() => setCurrentScreen('brandKb')}
                    onOpenAssets={() => setCurrentScreen('assets')}
                    onOpenLibrary={() => setCurrentScreen('library')}
                    onOpenSkills={() => setCurrentScreen('skills')}
                    canOpenAdmin={userRole === 'ops'}
                    onOpenAdmin={() => {
                      if (userRole !== 'ops') {
                        toast('仅内容运营可访问后台管理');
                        return;
                      }
                      toast('已进入品牌素材库后台管理');
                      setCurrentScreen('assets');
                    }}
                    newTask={newTask}
                    historyTab={homeHistoryTab}
                    onHistoryTab={setHomeHistoryTab}
                    historySearch={sessionSearch}
                    onHistorySearch={setSessionSearch}
                    sessions={homeTaskSessions.map((session) => ({
                      id: session.id,
                      title: session.title,
                      updatedAt: session.updatedAt,
                      stageLabel: sessionStageLabel(session),
                      canDelete: session.id !== STORYLINE_DEMO_SESSION_ID,
                    }))}
                    collects={homeCollectTasks.map((task) => ({
                      id: task.id,
                      title: task.title,
                      updatedAt: task.updatedAt,
                      sessionId: task.sessionId,
                      stageLabel: '意见收集',
                    }))}
                    currentSessionId={currentSessionId}
                    onOpenSession={openSession}
                    onDeleteSession={(id, title) => setDeleteConfirm({ id, title })}
                    onOpenCollect={(taskId, sessionId) => {
                      if (isReviewerRole(userRole)) {
                        openReviewTask(taskId);
                        return;
                      }
                      openSession(sessionId);
                    }}
                  />
                </div>
              )}
            </main>
        </div>
      </section>

      {/* Knowledge Library Screen */}
      <DeferredScreen active={currentScreen === 'library'} className="screen-full">
        <div className="page relative z-10 px-6 pb-8 lg:px-10">
          <button
            data-pearl-action
            type="button"
            className="mb-4 inline-flex items-center gap-1 text-[12px] font-medium text-muted-foreground transition hover:text-primary"
            onClick={goToHome}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            返回首页
          </button>

          <PersonalFavorites
            items={library}
            brand={currentBrand}
            onBrandChange={handleBrandChange}
            search={libSearch}
            onSearch={setLibSearch}
            selectedIds={libSelectedIds}
            onSelectedIds={setLibSelectedIds}
            onUpload={() => setPersonalKbUploadOpen(true)}
            onPreview={setPreviewMaterial}
            onDelete={setPersonalKbPendingDelete}
          />

          {personalKbUploadOpen ? (
            <PersonalKbSearchUploadModal
              brandName={currentBrand}
              existingItems={personalKbExistingItems}
              onClose={() => setPersonalKbUploadOpen(false)}
              onAddCms={addPersonalKbFromCms}
              onAddLocal={addPersonalKbFromLocal}
            />
          ) : null}

          <ConfirmModal
            open={Boolean(personalKbPendingDelete)}
            title="移除收藏"
            message={
              personalKbPendingDelete
                ? `从个人收藏夹移除「${personalKbPendingDelete.fileName || personalKbPendingDelete.title}」？${personalKbPendingDelete.posterProductId ? '任务中的原图会保留。' : ''}`
                : ''
            }
            confirmLabel="移除"
            cancelLabel="取消"
            danger
            onCancel={() => setPersonalKbPendingDelete(null)}
            onConfirm={() => {
              if (!personalKbPendingDelete) return;
              deleteKnowledgeItem(personalKbPendingDelete.id);
              setPersonalKbPendingDelete(null);
            }}
          />

          {libSelectedCount > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-white/70 px-4 py-3 shadow-sm">
              <div className="text-[12.5px] text-muted-foreground">
                已选 <span className="font-semibold text-foreground">{libSelectedCount}</span> 项收藏
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  data-action="quiet"
                  onClick={() => setLibSelectedIds([])}
                >
                  清空
                </button>
                <button
                  type="button"
                  data-action="primary"
                  onClick={startChatWithSelectedMaterials}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  添加至新对话
                </button>
              </div>
            </div>
          )}
        </div>
      </DeferredScreen>

      {/* Brand Knowledge Screen */}
      <DeferredScreen active={currentScreen === 'brandKb'} className="screen-full">
        <BrandKnowledgePage onNotify={toast} onBack={goToHome} canManage={userRole === 'ops'} />
      </DeferredScreen>

      {/* Personal Skills Screen */}
      <DeferredScreen active={currentScreen === 'skills'} className="screen-full">
        <PersonalSkillsPage onBack={goToHome} onNotify={toast} />
      </DeferredScreen>

      {/* Asset Library Screen */}
      <DeferredScreen active={currentScreen === 'assets'} className="screen-full">
        <AssetLibraryPage
          brand={currentBrand}
          onBrandChange={handleBrandChange}
          onNotify={toast}
          onBack={goToHome}
          canManage={userRole === 'ops'}
        />
      </DeferredScreen>

      {/* Workspace Screen */}
      <DeferredScreen active={currentScreen === 'workspace'}>
        <WorkspaceSurface
          ref={workspaceRef}
          data-compact-pane={visibleCompactPane}
          className={`workspace relative z-10 ${reviewFocusMode ? 'reviewer-focus' : ''} ${entryContext?.source === 'insight' ? 'image-studio-workspace' : ''} ${hideWorkspaceContextPanel ? 'no-context-workspace' : ''} ${!reviewFocusMode && (!contextPanelOpen || hideWorkspaceContextPanel) ? 'context-collapsed' : ''} ${!previewPanelOpen ? 'preview-collapsed' : ''} ${!reviewFocusMode && !chatPanelOpen ? 'chat-collapsed' : ''} ${previewChatSwapped ? 'preview-chat-swapped' : ''} ${composerEntry ? 'composer-entry' : ''}`}
          style={
            !reviewFocusMode && (contextPanelWidth != null || chatPanelWidth != null)
              ? {
                  gridTemplateColumns: workspacePaneColumns({
                    chatWidth: chatPanelWidth,
                    contextWidth: workspaceContextOpen ? contextPanelWidth : null,
                    swapped: previewChatSwapped,
                    twoPane: workspaceTwoPane,
                    contextOpen: workspaceContextOpen,
                    previewCollapsed: !previewPanelOpen,
                    chatCollapsed: !chatPanelOpen,
                  }),
                }
              : undefined
          }
        >
          <nav className="workspace-pane-picker" aria-label="工作台面板">
            {compactContextAvailable && <button type="button" aria-pressed={visibleCompactPane === 'context'} onClick={() => chooseCompactPane('context')}>{reviewFocusMode ? '审阅任务' : contextListTitle}</button>}
            <button type="button" aria-pressed={visibleCompactPane === 'preview'} onClick={() => chooseCompactPane('preview')}>预览</button>
            {compactChatAvailable && <button type="button" aria-pressed={visibleCompactPane === 'chat'} onClick={() => chooseCompactPane('chat')}>{reviewFocusMode ? '批注' : '对话'}</button>}
          </nav>
          {!reviewFocusMode && !hideWorkspaceContextPanel && (
          <aside className={`wpanel context context-sidebar ${contextPanelOpen ? 'open' : 'collapsed'}`}>
            {contextPanelOpen ? (
              <>
                <div className="context-sidebar-head">
                  <div className="context-sidebar-head-row">
                    <div className="context-sidebar-head-title workspace-panel-title">
                      <span className="context-sidebar-head-icon" aria-hidden>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <path d="M14 2v6h6" />
                          <path d="M16 13H8" />
                          <path d="M16 17H8" />
                          <path d="M10 9H8" />
                        </svg>
                      </span>
                      <h3 className="context-sidebar-title workspace-panel-title-text">
                        {contextListTitle}
                      </h3>
                    </div>
                    <button
                      data-action="quiet" data-icon-only
                      type="button"
                      className="context-sidebar-collapse-btn"
                      onClick={() => setContextPanelOpen(false)}
                      title={meetingWorkspace ? '收起场次列表' : seriesPosterWorkspace ? '收起产物列表' : videoProjectWorkspace ? '收起项目素材' : posterStudioWorkspace ? '收起任务摘要' : '收起引用素材'}
                      aria-label={meetingWorkspace ? '收起场次列表' : seriesPosterWorkspace ? '收起产物列表' : videoProjectWorkspace ? '收起项目素材' : posterStudioWorkspace ? '收起任务摘要' : '收起引用素材'}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M15 18l-6-6 6-6" />
                      </svg>
                    </button>
                  </div>
                </div>
                <div className="context-scroll">
                  {seriesPosterWorkspace ? (
                    <PosterProductList
                      requests={posterPlanB.requests}
                      currentId={posterPlanB.currentRequestId}
                      canCreate={Boolean(posterPlanB.mainKvUrl)}
                      onCreate={startNewPosterPlanB}
                      onSelect={openPosterPlanBItem}
                    />
                  ) : meetingWorkspace ? (
                    <MeetingProductList
                      sessions={meetingMaterials.sessions}
                      currentSessionId={
                        state.active === 'meeting-sessions' ? meetingMaterials.currentSessionId : null
                      }
                      activeTab={state.active === 'meeting-sessions' ? meetingMaterials.sessionTab : null}
                      canCreate={Boolean(meetingMaterials.mainKvUrl)}
                      onCreate={beginMeetingInfoForm}
                      onOpenSession={(sessionId) => openMeetingInfoForm(sessionId)}
                      onSelect={openMeetingProduct}
                    />
                  ) : videoProjectWorkspace ? (
                    <AiVideoAssetRail
                      clips={aiVideoClips}
                      selectedId={aiVideoFocus?.id ?? null}
                      onSelect={setAiVideoFocus}
                      onPreview={(target) => aiVideoApiRef.current?.openPreview(target)}
                      onSeek={(time) => aiVideoApiRef.current?.seek(time)}
                    />
                  ) : posterStudioWorkspace ? (
                    <PosterStudioIoList
                      state={imageStudio}
                      onPreviewInput={(item) => {
                        if (item.previewUrl) {
                          openMockImageInPreview(item.previewUrl, item.name);
                          return;
                        }
                        toast(`已打开材料「${item.name}」`);
                      }}
                      onPreviewOutput={(product) => {
                        if (product.status === 'ready') openPosterStudioTab(product.id);
                        else toast(product.status === 'failed' ? '该图片生成失败，可在画布中重试' : '图片仍在生成中');
                      }}
                      onRestoreOutput={(product) => {
                        addPosterProductToCanvas(product.id);
                        toast(`已将「${product.title}」加入画布`);
                      }}
                    />
                  ) : composerIntake ? (
                    <p className="composer-intake-empty">{COMPOSER_INTAKE_PENDING}</p>
                  ) : (
                  <ContextMaterialsPanel
                    library={workspaceLibrary}
                    uploadingItems={uploadingMaterials}
                    citedItemIds={citedLiteratureItemIds}
                    variant={taskMaterialVariant(entryContext?.source)}
                    stage={
                      state.active === 'storyline'
                        ? 'storyline'
                        : state.active === 'ppt-outline' ||
                            state.active === 'article-outline' ||
                            state.active === 'long-image-outline'
                          ? 'outline'
                          : null
                    }
                    unclassified={composerIntake}
                    onOpenPicker={(category) => {
                      setPickerTarget('workspace');
                      setPickerCat(category);
                      setPickerMode('reference');
                      setPickerOpen(true);
                    }}
                    onPreview={setPreviewMaterial}
                    onCancelUpload={cancelUploadingMaterial}
                    onRemove={(item) => {
                      setLibrary((prev) =>
                        prev.map((entry) =>
                          entry.id === item.id ? { ...entry, referenced: false } : entry
                        )
                      );
                      const pill = materialAttachmentPill(item);
                      setAttachments((prev) => prev.filter((entry) => entry !== pill));
                      if (previewMaterial?.id === item.id) setPreviewMaterial(null);
                      toast(`已从引用素材中移除「${item.title}」`);
                    }}
                    onRecategorize={(item, category, label) => {
                      setLibrary((prev) =>
                        prev.map((entry) => (entry.id === item.id ? { ...entry, cat: category } : entry))
                      );
                      toast(`已将「${item.title}」调整到「${label || category}」`);
                    }}
                  />
                  )}
                </div>
              </>
            ) : (
              <button
                type="button"
                className="context-sidebar-expand-tab"
                onClick={() => setContextPanelOpen(true)}
                title={meetingWorkspace ? '展开场次列表' : seriesPosterWorkspace ? '展开产物列表' : videoProjectWorkspace ? '展开项目素材' : posterStudioWorkspace ? '展开任务摘要' : '展开引用素材'}
                aria-label={meetingWorkspace ? '展开场次列表' : seriesPosterWorkspace ? '展开产物列表' : videoProjectWorkspace ? '展开项目素材' : posterStudioWorkspace ? '展开任务摘要' : '展开引用素材'}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <path d="M14 2v6h6" />
                </svg>
                <span className="context-sidebar-expand-label">{meetingWorkspace ? '场次' : seriesPosterWorkspace ? '产物' : posterStudioWorkspace ? '摘要' : '素材'}</span>
              </button>
            )}
          </aside>
          )}

          {!reviewFocusMode ? (
          <main className={`wpanel chat relative overflow-hidden ${chatPanelOpen ? 'open' : 'collapsed'}`}>
            {chatPanelOpen ? (
            <>
            <SparkleField />
            <Tabs.Root className="relative z-10 flex h-full min-h-0 flex-col" value={activeRightTab}
              onValueChange={(tab) => {
                if (tab === 'ai' || tab === 'tasks' || tab === 'comments') setCreatorRightTab(tab);
              }}>
            <div className="chat-head">
              <div className="chat-head-row">
              <div className="chat-title workspace-panel-title">
                <span className="context-sidebar-head-icon" aria-hidden>
                  <MessageSquare className="h-4 w-4" strokeWidth={2.2} />
                </span>
                {isEditingTitle ? (
                  <input
                    type="text"
                    className="input workspace-panel-title-input"
                    value={taskTitle}
                    onChange={e => {
                      if (entryContext?.source==='insight') autoTitleSessionRef.current=currentSessionId;
                      setTaskTitle(e.target.value);
                    }}
                    onBlur={commitTitleEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        commitTitleEdit();
                      }
                      if (e.key === 'Escape') {
                        setIsEditingTitle(false);
                      }
                    }}
                    autoFocus
                  />
                ) : (
                  <h3
                    className="workspace-panel-title-text"
                    title={taskTitle}
                    onClick={() => setIsEditingTitle(true)}
                    style={{ cursor: 'pointer' }}
                  >
                    {taskTitle}
                  </h3>
                )}
                {selectedProduct && !(entryContext?.source === 'insight' && taskTitle.includes(selectedProduct.name)) && (
                  <span className="task-product-chip" title={`${selectedProduct.en} · ${selectedProduct.hint}`}>
                    {selectedProduct.name}
                  </span>
                )}
                {(flowEntry === 'conferencePoster' || entryContext?.source === 'poster') &&
                  currentMeetingSession(meetingMaterials)?.name.trim() && (
                    <span className="task-product-chip">
                      当前场次：{currentMeetingSession(meetingMaterials)?.name}
                    </span>
                  )}
              </div>
              <button
                data-action="quiet" data-icon-only
                type="button"
                className="context-sidebar-collapse-btn"
                onClick={() => setChatPanelOpen(false)}
                title="收起对话"
                aria-label="收起对话"
              >
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.5} />
              </button>
              </div>
            </div>

            <Tabs.List className="creator-right-tabs" aria-label="对话、任务与批注">
              <Tabs.Trigger value="ai" className={activeRightTab === 'ai' ? 'active' : ''}>
                对话
              </Tabs.Trigger>
              {showVersionTasksTab && (
              <Tabs.Trigger value="tasks" className={activeRightTab === 'tasks' ? 'active' : ''}>
                当前版本任务
                {runningModificationTaskCount > 0 && (
                  <span>{runningModificationTaskCount}</span>
                )}
              </Tabs.Trigger>
              )}
              {hasCompletedContentReview && (
                <Tabs.Trigger value="comments"
                  className={activeRightTab === 'comments' ? 'active' : ''}
                  onFocus={refreshReviewTasks}
                >
                  批注
                  {creatorVisibleComments.length > 0 && <span>{creatorVisibleComments.length}</span>}
                </Tabs.Trigger>
              )}
            </Tabs.List>

            <Tabs.Content value="ai" className="creator-right-content">
            {activeRightTab === 'ai' && (
            <>
            {activeReviewTaskId && activeReviewTask && (
                <div className="review-task-banner">
                  <div>
                    <strong>团队修改任务</strong>
                    <div className="small">
                      {activeReviewTask.title} · 截止 {activeReviewTask.deadline.replace('T', ' ')} · 分配人 {activeReviewTask.assignerName}
                    </div>
                  </div>
                  <div className="quick-row">
                    <button
                      data-action="secondary"
                      type="button"
                      className="btn soft"
                      onClick={() => {
                        setActiveReviewTaskId(null);
                        goToHome();
                      }}
                    >
                      返回首页
                    </button>
                  </div>
                </div>
            )}

            <div className="chat-feed" role="region" aria-label="对话记录" ref={feedRef}>
              {messages.map((msg, idx) => (
                <Fragment key={msg.posterActivity?.id ?? idx}>
                <div className={`msg ${msg.role}`}>
                  <span className="sr-only">{msg.role === 'user' ? '用户' : 'AI 助手'}：</span>
                  <div className="bubble">
                    {msg.role === 'user' && msg.posterActivity && (
                      <SentPosterAttachments items={msg.posterAttachments ??
                        imageStudio.archive?.filter(input => input.messageId === msg.posterActivity?.id)} />
                    )}
                    <div dangerouslySetInnerHTML={{ __html: idx === 0 && msg.role === 'ai' ? promoPptWelcome(msg.html, state.active) : msg.html }} />
                    {msg.imageUrl && (
                      <div
                        className={`chat-generated-image${entryContext?.source === 'insight' ? ' is-poster-studio' : ''}`}
                        draggable={entryContext?.source === 'insight'}
                        onDragStart={(event) => {
                          if (entryContext?.source !== 'insight') return;
                          const productId =
                            msg.imageProductId ||
                            imageStudio.products.find((item) => item.imageUrl === msg.imageUrl)?.id;
                          if (!productId) return;
                          event.dataTransfer.setData(POSTER_PRODUCT_DRAG, productId);
                          event.dataTransfer.setData('text/plain', msg.imageTitle || '海报图片');
                          event.dataTransfer.effectAllowed = 'copy';
                        }}
                      >
                        <button
                          type="button"
                          className="chat-generated-image-hit"
                          onClick={() => {
                            if (entryContext?.source === 'insight') {
                              const productId =
                                msg.imageProductId ||
                                imageStudio.products.find((item) => item.imageUrl === msg.imageUrl)?.id;
                              if (productId) {
                                openPosterStudioTab(productId);
                                return;
                              }
                            }
                            const url = msg.imageUrl || WORKSPACE_MOCK_IMAGE.dataUrl;
                            const title = msg.imageTitle || WORKSPACE_MOCK_IMAGE.title;
                            const assetKey = msg.imageAssetKey as VisualAssetKey | undefined;
                            openMockImageInPreview(url, title, assetKey);
                            if (longImageOutline && !assetKey) openImageEditor(url, 0);
                          }}
                        >
                          <img src={msg.imageUrl} alt={msg.imageTitle || 'AI 生成图片'} title={msg.imageTitle} />
                        </button>
                        {entryContext?.source === 'insight' ? (
                          <div className="chat-generated-image-hover">
                            <button
                              data-action="secondary"
                              type="button"
                              className="btn soft"
                              onClick={() => {
                                const productId =
                                  msg.imageProductId ||
                                  imageStudio.products.find((item) => item.imageUrl === msg.imageUrl)?.id;
                                if (!productId) return;
                                const product = imageStudio.products.find((item) => item.id === productId);
                                if (product?.onCanvas === false) addPosterProductToCanvas(productId);
                                else locatePosterProduct(productId);
                              }}
                            >
                              {(() => {
                                const productId =
                                  msg.imageProductId ||
                                  imageStudio.products.find((item) => item.imageUrl === msg.imageUrl)?.id;
                                const product = imageStudio.products.find((item) => item.id === productId);
                                return product?.onCanvas === false ? '添加至画布' : '定位到画布';
                              })()}
                            </button>
                          </div>
                        ) : (
                        <div className="chat-generated-image-actions">
                          <button
                            data-action="secondary"
                            type="button"
                            className="btn soft"
                            onClick={() => {
                              const url = msg.imageUrl || WORKSPACE_MOCK_IMAGE.dataUrl;
                              const title = msg.imageTitle || WORKSPACE_MOCK_IMAGE.title;
                              const assetKey = msg.imageAssetKey as VisualAssetKey | undefined;
                              openMockImageInPreview(url, title, assetKey);
                              if (longImageOutline && !assetKey) openImageEditor(url, 0);
                            }}
                          >
                            {msg.imageActionLabel || '修改此图片'}
                          </button>
                          {hasGeneratedPpt && (
                            <button
                              data-action="secondary"
                              type="button"
                              className="btn primary"
                              onClick={() => insertChatImageIntoCurrentPpt(msg.imageUrl || '')}
                            >
                              一键插入
                            </button>
                          )}
                        </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                {msg.posterActivity && msg.posterActivity.steps.length > 0 && (
                  <PosterActivity steps={msg.posterActivity.steps} locale={getLang()} />
                )}
                </Fragment>
              ))}
            </div>

            <div className="composer">
              {entryContext?.source === 'more' &&
              state.active === 'video-render' &&
              videoStudio.clipsReady &&
              !videoStudio.finalReady &&
              videoStudio.selectedClipIds.length > 0 ? (
                <div className="video-studio-selected-text" aria-label="已选视频片段">
                  <span className="video-studio-selected-label">已选</span>
                  {videoStudio.selectedClipIds.map((clipId) => {
                    const clip = findShotDef(clipId, videoStudio.storyboard);
                    if (!clip) return null;
                    return (
                      <button
                        key={clipId}
                        type="button"
                        className="video-studio-selected-chip"
                        title={`取消选择 ${clip.name}`}
                        onClick={() => applyVideoStudioAction({ type: 'removeClipSelect', id: clipId })}
                      >
                        {clip.range} · {clip.name}
                        <span aria-hidden>×</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
              {entryContext?.source === 'more' && aiVideoFocus ? (
                <div className="video-studio-selected-text" aria-label="已选视频对象">
                  <button
                    type="button"
                    className="ai-video-focus-chip"
                    title="取消选择"
                    onClick={() => setAiVideoFocus(null)}
                  >
                    {aiVideoFocus.label}
                    <span aria-hidden>×</span>
                  </button>
                </div>
              ) : null}
              {attachments.length > 0 && (
                <div className="attach-row">
                  {attachments.map((pill, i) => (
                    <span
                      key={`${pill}-${i}`}
                      className={`attach-pill ${pill.endsWith('×') ? 'removable' : ''}`}
                      onClick={() => pill.endsWith('×') && removeAttachment(i)}
                      title={pill.endsWith('×') ? '点击移除' : undefined}
                    >
                      {pill}
                    </span>
                  ))}
                </div>
              )}
              {selectedPrompt && (
                <div className="attach-row">
                  <span className="prompt-token">{selectedPrompt}</span>
                </div>
              )}
              {workspaceElementSel && (
                <div className="attach-row">
                  <span className="prompt-token">
                    已选中 · {longImageOutline && state.active === 'visual'
                      ? '长图'
                      : `第 ${workspaceElementSel.slideIndex + 1} 页`} · {workspaceElementSel.label}
                  </span>
                </div>
              )}
              {entryContext?.source === 'insight' && imageStudio.queue.length ? (
                <div className="poster-chat-queue" aria-label="等待处理的消息">
                  {imageStudio.queue.map((item) => (
                    <div key={item.id} className="poster-chat-queue-item">
                      <div style={{ minWidth: 0 }}>
                        <SentPosterAttachments items={messageAttachments(item.snapshot.roundInputs)} />
                        <p>{item.text}</p>
                      </div>
                      <div className="poster-chat-queue-actions">
                        <button
                          type="button"
                          onClick={() => {
                            editingQueueIdRef.current = item.id;
                            setEditingQueueId(item.id);
                            setInputValue(item.text);
                          }}
                        >
                          {editingQueueId === item.id ? '正在编辑' : '编辑'}
                        </button>
                        {editingQueueId === item.id && <button type="button" onClick={() => { clearQueueEditing(); setInputValue(''); void drainPosterQueueRef.current(); }}>取消编辑</button>}
                        <button
                          type="button"
                          onClick={() => discardPosterQueueItem(item.id)}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
              {entryContext?.source === 'insight' && imageStudio.selectedIds.length ? (
                <div className="poster-chat-refs" aria-label="已选图片">
                  {imageStudio.selectedIds.map((productId, index) => {
                    const product = imageStudio.products.find((item) => item.id === productId);
                    if (!product || product.status === 'failed') return null;
                    return (
                      <div
                        key={product.id}
                        className={`poster-chat-ref${product.status === 'generating' ? ' is-generating' : ''}`}
                        title={`图${index + 1} ${product.title}${product.status === 'generating' ? (product.manualAction === 'cutout' ? '（抠图中）' : '（生成中）') : ''}`}
                      >
                        <span className="poster-chat-ref-index">图{index + 1}</span>
                        {product.status === 'generating' ? (
                          <span className="poster-chat-ref-pending">{product.manualAction === 'cutout' ? '抠图中' : '生成中'}</span>
                        ) : (
                          <img src={product.imageUrl} alt={product.title} />
                        )}
                        <button
                          type="button"
                          aria-label={`移除 ${product.title}`}
                          onClick={() =>
                            setImageStudio((prev) => ({
                              ...prev,
                              autoSelected:false, selectedIds: prev.selectedIds.filter((id) => id !== product.id),
                            }))
                          }
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : null}
              {entryContext?.source === 'insight' ? (
                <PosterBrandElementChips
                  elements={imageStudio.inputs.filter((input) => input.kind === 'brand-element' && imageStudio.roundInputIds.includes(input.id))}
                  onRemove={(id) => patchImageStudio((prev) => ({ ...prev, roundInputIds: prev.roundInputIds.filter((inputId) => inputId !== id), inputs: prev.inputs.filter((input) => input.id !== id || input.used) }))}
                />
              ) : null}
              {entryContext?.source === 'insight' &&
              ((POSTER_SHOW_CANVA_AND_EDITABLE_ENTRIES && imageStudio.useCanva) ||
                imageStudio.useBrandColors ||
                (POSTER_SHOW_CANVA_AND_EDITABLE_ENTRIES && imageStudio.editableOutput) ||
                imageStudio.skillName) ? (
                <div className="poster-chat-tags attach-row">
                  {imageStudio.skillName ? (
                    <span
                      className="attach-pill removable"
                      title="点击取消 Skill"
                      onClick={() =>
                        setImageStudio((prev) => ({ ...prev, skillId: null, skillName: null }))
                      }
                    >
                      Skill · {imageStudio.skillName} ×
                    </span>
                  ) : null}
                  {POSTER_SHOW_CANVA_AND_EDITABLE_ENTRIES && imageStudio.useCanva ? (
                    <span
                      className="attach-pill removable is-canva"
                      title="点击取消 Canva"
                      onClick={() => setImageStudio((prev) => ({ ...prev, useCanva: false }))}
                    >
                      Canva ×
                    </span>
                  ) : null}
                  {imageStudio.useBrandColors ? (
                    <span
                      className="attach-pill removable"
                      title="点击取消品牌规范"
                      onClick={() => patchImageStudio((prev) => ({ ...prev, useBrandColors: false }))}
                    >
                      {posterBrand ? `${posterBrand.product.name} · 品牌规范 ×` : '使用品牌规范 ×'}
                    </span>
                  ) : null}
                  {POSTER_SHOW_CANVA_AND_EDITABLE_ENTRIES && imageStudio.editableOutput ? (
                    <span
                      className="attach-pill removable"
                      title="点击取消可编辑图片"
                      onClick={() => setImageStudio((prev) => ({ ...prev, editableOutput: false }))}
                    >
                      可编辑图片 ×
                    </span>
                  ) : null}
                </div>
              ) : null}
              {entryContext?.source === 'insight' && <>
                <PosterDraftAttachments
                  items={imageStudio.roundInputIds.flatMap(id => {
                    const input = imageStudio.inputs.find(item => item.id === id);
                    return input && input.kind !== 'brand-element' ? [input] : [];
                  })}
                  pending={pendingPosterFiles}
                  cancel={posterUploads.remove}
                  retry={posterUploads.retry}
                  remove={id => {
                    const item = imageStudio.inputs.find(input => input.id === id);
                    if (item && !item.used && currentSessionId && !imageStudio.archive?.some(a => a.id === id))
                      void removeDocument(currentSessionId, item.previewUrl ?? id).catch(() => toast('本地素材清理失败。'));
                    patchImageStudio(prev => ({
                      ...prev,
                      inputs: prev.inputs.filter(entry => entry.id !== id || entry.used || prev.archive?.some(a => a.id === id)),
                      roundInputIds: prev.roundInputIds.filter(inputId => inputId !== id),
                      uploadFileName: undefined,
                    }));
                  }}
                />
                <input
                  ref={imageStudioUploadRef}
                  type="file"
                  hidden
                  multiple
                  accept=".png,.jpg,.jpeg,.webp,.txt,.md,.csv,.docx"
                  onChange={event => {
                    const files = Array.from(event.currentTarget.files ?? []);
                    event.currentTarget.value = '';
                    if (files.length) attachPosterFiles(files);
                  }}
                />
              </>}

              <ComposerShell
                listening={speech.listening}
                onFiles={posterStudioWorkspace ? attachPosterFiles : attachChatFiles}
                onPosterDrop={!posterStudioWorkspace ? undefined : (productId, inputId) => {
                  if (productId) {
                    setImageStudio((prev) => ({
                      ...prev,
                      autoSelected:false, selectedIds: prev.selectedIds.includes(productId)
                        ? prev.selectedIds
                        : [...prev.selectedIds, productId],
                    }));
                    toast('已引用该图片，可直接对话修改或参考生成');
                  } else if (inputId) {
                    const input = imageStudio.inputs.find((item) => item.id === inputId);
                    if (input) {
                      setImageStudio((prev) => ({
                        ...prev,
                        roundInputIds: prev.roundInputIds.includes(inputId)
                          ? prev.roundInputIds
                          : [...prev.roundInputIds, inputId],
                      }));
                    }
                    toast(input ? `已引用材料「${input.name}」` : '已引用输入材料');
                  }
                }}
              >
                {speech.listening ? (
                  <div className="compose-voice-live" aria-live="polite">
                    <span className="compose-voice-bars" aria-hidden>
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="compose-voice-label">
                      {speech.interimTranscript.trim() || '正在聆听…'}
                    </span>
                  </div>
                ) : (
                  <div className="compose-input-wrap">
                    <textarea
                      className="compose-input"
                      aria-label="对话消息"
                      placeholder={getComposerPlaceholder()}
                      value={inputValue}
                      rows={2}
                      onChange={(e) => {
                        setInputValue(e.target.value);
                        voiceBaseRef.current = e.target.value;
                      }}
                      disabled={workspaceElementBusy}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          send();
                        }
                      }}
                    />
                  </div>
                )}
                <div className="compose-toolbar">
                  <div className="compose-toolbar-start">
                  <div
                    className={`compose-attach-wrap${entryContext?.source === 'insight' ? ' is-poster-tools' : ''}`}
                    ref={composePlusMenuRef}
                  >
                    <button
                      data-action="quiet" data-icon-only
                      type="button"
                      className={`compose-attach${composePlusMenuOpen ? ' is-open' : ''}`}
                      title="添加附件"
                      aria-label="添加附件"
                      aria-expanded={
                        entryContext?.source === 'insight' ? composePlusMenuOpen : undefined
                      }
                      aria-haspopup={entryContext?.source === 'insight' ? 'menu' : undefined}
                      onClick={() => {
                        if (speech.listening) return;
                        if (entryContext?.source === 'insight') {
                          setComposePlusMenuOpen((open) => !open);
                          setPosterSkillMenuOpen(false);
                                              return;
                        }
                        openMaterialPicker('chat');
                      }}
                      disabled={speech.listening}
                    >
                      <Plus className="h-4 w-4" strokeWidth={2.4} />
                    </button>
                    {entryContext?.source === 'insight' && composePlusMenuOpen ? (
                      <div className="compose-plus-menu is-wide" role="menu" aria-label="添加">
                        {posterSkillMenuOpen ? (
                          <div className="compose-plus-menu-section">
                            <div className="compose-plus-menu-label">选择 Skill</div>
                            <div className="compose-plus-skill-list">
                              {posterSkills.map((skill) => (
                                <button
                                  key={skill.id}
                                  type="button"
                                  role="menuitem"
                                  className={`compose-plus-menu-item${imageStudio.skillId === skill.id ? ' is-active' : ''}`}
                                  onClick={() => {
                                    setImageStudio((prev) => ({
                                      ...prev,
                                      skillId: skill.id,
                                      skillName: skill.name,
                                    }));
                                    setPosterSkillMenuOpen(false);
                                    setComposePlusMenuOpen(false);
                                  }}
                                >
                                  <span className="compose-plus-menu-copy">
                                    <strong>{skill.name}</strong>
                                    <small>{skill.description}</small>
                                  </span>
                                  {imageStudio.skillId === skill.id ? (
                                    <Check className="compose-plus-menu-check h-4 w-4" />
                                  ) : null}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="compose-plus-menu-section">
                              <div className="compose-plus-menu-label">添加素材</div>
                              <button
                                type="button"
                                role="menuitem"
                                className="compose-plus-menu-item"
                                onClick={() => {
                                  setComposePlusMenuOpen(false);
                                  imageStudioUploadRef.current?.click();
                                }}
                              >
                                <span className="compose-plus-menu-icon" aria-hidden>
                                  <Paperclip className="h-4 w-4" strokeWidth={2.2} />
                                </span>
                                <span className="compose-plus-menu-copy">
                                  <strong>上传附件</strong>
                                  <small>PNG、JPG、WebP、DOCX、TXT、MD、CSV</small>
                                </span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className="compose-plus-menu-item"
                                onClick={() => { setComposePlusMenuOpen(false); setPosterFavoriteTask(posterTaskId); }}
                              >
                                <span className="compose-plus-menu-icon" aria-hidden>
                                  <Bookmark className="h-4 w-4" strokeWidth={2.2} />
                                </span>
                                <span className="compose-plus-menu-copy">
                                  <strong>个人收藏夹</strong>
                                </span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className="compose-plus-menu-item"
                                onClick={() => { setComposePlusMenuOpen(false); setPosterBrandPickerOpen(true); }}
                              >
                                <span className="compose-plus-menu-icon" aria-hidden>
                                  <ImagePlus className="h-4 w-4" strokeWidth={2.2} />
                                </span>
                                <span className="compose-plus-menu-copy">
                                  <strong>添加品牌元素</strong>
                                </span>
                              </button>
                            </div>
                            <div className="compose-plus-menu-section">
                              <div className="compose-plus-menu-label">工具</div>
                              <button
                                type="button"
                                role="menuitem"
                                className="compose-plus-menu-item"
                                onClick={() => setPosterSkillMenuOpen(true)}
                              >
                                <span className="compose-plus-menu-icon" aria-hidden>
                                  <Sparkles className="h-4 w-4" strokeWidth={2.2} />
                                </span>
                                <span className="compose-plus-menu-copy">
                                  <strong>选择 Skill</strong>
                                </span>
                              </button>
                              {POSTER_SHOW_CANVA_AND_EDITABLE_ENTRIES ? (
                              <button
                                type="button"
                                role="menuitem"
                                className={`compose-plus-menu-item${imageStudio.useCanva ? ' is-active' : ''}`}
                                onClick={() => {
                                  setImageStudio((prev) => ({
                                    ...prev,
                                    useCanva: !prev.useCanva,
                                    editableOutput: !prev.useCanva ? false : prev.editableOutput,
                                  }));
                                  setComposePlusMenuOpen(false);
                                }}
                              >
                                <span className="compose-plus-menu-icon is-canva" aria-hidden>
                                  C
                                </span>
                                <span className="compose-plus-menu-copy">
                                  <strong>选择 Canva</strong>
                                </span>
                                {imageStudio.useCanva ? <Check className="compose-plus-menu-check h-4 w-4" /> : null}
                              </button>
                              ) : null}
                            </div>
                            <div className="compose-plus-menu-section">
                              <div className="compose-plus-menu-label">生成设置</div>
                              <div className="poster-brand-setting-row">
                                <button
                                  type="button"
                                  role="menuitem"
                                  className={`compose-plus-menu-item${imageStudio.useBrandColors ? ' is-active' : ''}`}
                                  aria-pressed={imageStudio.useBrandColors}
                                  disabled={!posterPalette.length && !imageStudio.useBrandColors}
                                  title={posterPalette.length ? undefined : '当前产品暂无品牌规范'}
                                  onClick={() => {
                                    patchImageStudio((prev) => ({ ...prev, useBrandColors: !prev.useBrandColors }));
                                    setComposePlusMenuOpen(false);
                                  }}
                                >
                                  <span className="compose-plus-menu-copy"><strong>使用品牌规范</strong></span>
                                  {imageStudio.useBrandColors ? <Check className="compose-plus-menu-check h-4 w-4" /> : null}
                                </button>
                                <button type="button" className="poster-brand-palette poster-brand-view-button" title={posterBrand ? `${posterBrand.product.name}（${posterBrand.generic}） · 查看品牌规范` : '查看品牌规范'} aria-label="查看品牌规范" onClick={() => { setComposePlusMenuOpen(false); setPosterBrandGuidelinesOpen(true); }}>
                                  {posterPalette.length ? posterPalette.map((color) => (
                                    <span key={color} className="poster-brand-swatch" style={{ backgroundColor: color }} title={color} />
                                  )) : <span>查看</span>}
                                </button>
                              </div>
                              {POSTER_SHOW_CANVA_AND_EDITABLE_ENTRIES ? (
                              <button
                                type="button"
                                role="menuitem"
                                className={`compose-plus-menu-item${imageStudio.editableOutput ? ' is-active' : ''}`}
                                onClick={() => {
                                  if (imageStudio.useCanva) {
                                    toast('Canva 出图请在 Canva 中继续编辑');
                                    setComposePlusMenuOpen(false);
                                    return;
                                  }
                                  setImageStudio((prev) => ({ ...prev, editableOutput: !prev.editableOutput }));
                                  setComposePlusMenuOpen(false);
                                }}
                              >
                                <span className="compose-plus-menu-copy">
                                  <strong>生成可编辑图片</strong>
                                </span>
                                {imageStudio.editableOutput ? <Check className="compose-plus-menu-check h-4 w-4" /> : null}
                              </button>
                              ) : null}
                            </div>
                          </>
                        )}
                      </div>
                    ) : null}
                  </div>
                  </div>
                  <div className="compose-actions">
                    {!speech.listening && posterStudioWorkspace && (
                      <PosterModelPicker
                        value={posterModel}
                        connected={Boolean(posterConfig?.configured)} localOnly={posterConfig?.localOnly}
                        hosted={posterConfig?.hosted} publicAccess={posterConfig?.publicAccess}
                        onChange={setPosterModel}
                        onConnect={openPosterConnection}
                      />
                    )}
                    {!speech.listening && !posterStudioWorkspace && (
                      <select
                        className="model-select model-pool-select"
                        value={selectedModel}
                        onChange={(e) => setSelectedModel(e.target.value as ModelPool)}
                        aria-label="选择模型池"
                        title="模型池：快速 / 均衡 / 极致"
                      >
                        {MODEL_POOL_OPTIONS.map((pool) => (
                          <option key={pool} value={pool}>
                            {pool}
                          </option>
                        ))}
                      </select>
                    )}
                    {speech.listening ? (
                      <>
                        <button
                          data-action="quiet" data-icon-only
                          type="button"
                          className="compose-voice-stop"
                          onClick={stopVoiceInput}
                          title="停止录音"
                          aria-label="停止录音"
                        >
                          <Square className="h-3.5 w-3.5" strokeWidth={2.6} fill="currentColor" />
                        </button>
                        <button
                          data-action="primary" data-icon-only
                          type="button"
                          className="compose-send"
                          onClick={send}
                          disabled={workspaceElementBusy || !(inputValue.trim() || speech.interimTranscript.trim())}
                          title="发送"
                          aria-label="发送"
                        >
                          <ArrowUp className="h-4 w-4" strokeWidth={2.6} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          data-action="quiet" data-icon-only
                          type="button"
                          className="compose-mic"
                          onClick={startVoiceInput}
                          disabled={workspaceElementBusy}
                          title="语音输入"
                          aria-label="语音输入"
                        >
                          <Mic className="h-4 w-4" strokeWidth={2.4} />
                        </button>
                        <button
                          data-action="primary" data-icon-only
                          type="button"
                          className="compose-send"
                          onClick={send}
                          disabled={workspaceElementBusy || !inputValue.trim()}
                          title={workspaceElementBusy ? '修改中…' : '发送'}
                          aria-label={workspaceElementBusy ? '修改中' : '发送'}
                        >
                          {workspaceElementBusy ? (
                            <span className="compose-send-label">…</span>
                          ) : (
                            <ArrowUp className="h-4 w-4" strokeWidth={2.6} />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </ComposerShell>
            </div>
            </>
            )}
            </Tabs.Content>
            {showVersionTasksTab && <Tabs.Content value="tasks" className="creator-right-content">
            {activeRightTab === 'tasks' && (
              <div className="creator-tasks-view">
                <div className="creator-tasks-panel">
                  <div className="creator-tasks-summary">
                    <div className="creator-tasks-summary-title">
                      {showingVisualTasks ? (
                        <ImageIcon className="h-3.5 w-3.5 text-(color:--vi-10)" strokeWidth={2.4} />
                      ) : (
                        <Presentation className="h-3.5 w-3.5 text-(color:--vi-10)" strokeWidth={2.4} />
                      )}
                      <strong>
                        {showingVisualTasks
                          ? `${
                              previewedImageAssetKey === 'mobile'
                                ? '手机版海报'
                                : previewedImageAssetKey === 'poster'
                                  ? '会议海报'
                                  : '主KV'
                            }任务`
                          : `第 ${creatorPptPageIndex + 1} 页任务`}
                      </strong>
                      <span className="creator-tasks-count">{contextModificationTasks.length}</span>
                    </div>
                    <Suspense fallback={<span className="size-8 shrink-0" aria-hidden />}>
                      <TaskStatusFilter tasks={contextModificationTasks}
                        value={modificationTaskFilter} onChange={setModificationTaskFilter} />
                    </Suspense>
                  </div>
                  <div className="creator-tasks-list">
                    {filteredModificationTasks.length > 0 ? (
                      filteredModificationTasks.map((task) => (
                        <article
                          key={task.id}
                          className={`creator-task-card status-${task.status}`}
                        >
                          <div className="creator-task-card-main">
                            <span
                              className={`creator-task-card-icon tone-${
                                task.status === 'completed'
                                  ? 'green'
                                  : task.status === 'running'
                                    ? 'blue'
                                    : 'muted'
                              }`}
                              aria-hidden
                            >
                              {showingVisualTasks ? (
                                <ImageIcon className="h-3.5 w-3.5 text-white" strokeWidth={2.4} />
                              ) : (
                                <Presentation className="h-3.5 w-3.5 text-white" strokeWidth={2.4} />
                              )}
                            </span>
                            <div className="creator-task-card-body">
                              <div className="creator-task-card-head">
                                <span className={`creator-task-status status-${task.status}`}>
                                  {MODIFICATION_TASK_STATUS_LABEL[task.status]}
                                </span>
                                <span className="creator-task-target">{task.targetLabel}</span>
                              </div>
                              <p className="creator-task-prompt">{task.prompt}</p>
                              {task.resultSummary && (
                                <p className="creator-task-summary">{task.resultSummary}</p>
                              )}
                              <div className="creator-task-meta">
                                <span>更新于 {formatModificationTaskTime(task.updatedAt)}</span>
                              </div>
                              <div className="creator-task-actions">
                                {(task.slideSnapshot || task.imageSnapshot) && task.status !== 'cancelled' && (
                                  <button
                                    data-action="secondary"
                                    type="button"
                                    className="btn primary"
                                    onClick={() => setRollbackConfirm(task)}
                                  >
                                    回退至此
                                  </button>
                                )}
                                {task.status === 'running' && (
                                  <button
                                    data-action="danger"
                                    type="button"
                                    className="btn warn"
                                    onClick={() => cancelModificationTask(task.id)}
                                  >
                                    取消任务
                                  </button>
                                )}
                                {task.status === 'cancelled' && (
                                  <button
                                    data-action="secondary"
                                    type="button"
                                    className="btn primary"
                                    onClick={() => restartModificationTask(task.id)}
                                  >
                                    重新运转
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </article>
                      ))
                    ) : (
                      <div className="creator-tasks-empty">
                        {contextModificationTasks.length > 0 && modificationTaskFilter !== 'all'
                          ? '没有符合此筛选条件的任务'
                          : showingVisualTasks ? '当前图片暂无修改任务' : '当前页面暂无修改任务'}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            </Tabs.Content>}
            {hasCompletedContentReview && <Tabs.Content value="comments" className="creator-right-content">
            {activeRightTab === 'comments' && (
              <div className="creator-comments-view">
                <div className="creator-comments-panel">
                  <div className="creator-comments-summary">
                    <div className="creator-comments-summary-title">
                      <MessageSquare className="h-3.5 w-3.5 text-(color:--vi-10)" strokeWidth={2.4} />
                      <strong>
                        {creatorCommentContentType === 'ppt'
                          ? `第 ${creatorPptPageIndex + 1} 页批注`
                          : `${TEAM_CONTENT_LABELS[creatorCommentContentType]}批注`}
                      </strong>
                    </div>
                    <span className="creator-comments-count">{creatorVisibleComments.length}</span>
                  </div>
                  <div className="creator-comments-list">
                    {creatorVisibleComments.length > 0 ? (
                      creatorVisibleComments.map(({ taskId, reviewerName, reviewerDept, comment }) => (
                        <article key={comment.id} className="creator-comment-thread">
                          <div className="creator-comment-card-main">
                            <span className="creator-comment-card-icon" aria-hidden>
                              <MessageSquare className="h-3.5 w-3.5 text-white" strokeWidth={2.4} />
                            </span>
                            <div className="creator-comment-card-body">
                              <div className="creator-comment-meta">
                                <strong>
                                  {reviewCommentScopeLabel(
                                    creatorCommentContentType,
                                    comment.pageNumber
                                  )}{' '}
                                  · {reviewerName}
                                </strong>
                                <span className="creator-comment-dept">{reviewerDept}</span>
                              </div>
                              <p>{comment.content}</p>
                              {comment.imageUrl && (
                                <a
                                  className="comment-attach-image-link"
                                  href={comment.imageUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <img
                                    src={comment.imageUrl}
                                    alt="批注附图"
                                    className="comment-attach-image"
                                  />
                                </a>
                              )}
                              {(comment.replies || []).map((reply) => (
                                <div
                                  key={reply.id}
                                  className={`creator-comment-reply ${
                                    reply.authorRole === 'ops' ? 'reply-ops' : 'reply-reviewer'
                                  }`}
                                >
                                  <strong>{reply.authorName} 回复</strong>
                                  {reply.content ? <span>{reply.content}</span> : null}
                                  {reply.imageUrl && (
                                    <a
                                      className="comment-attach-image-link"
                                      href={reply.imageUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      <img
                                        src={reply.imageUrl}
                                        alt="回复附图"
                                        className="comment-attach-image"
                                      />
                                    </a>
                                  )}
                                </div>
                              ))}
                              <div className="creator-comment-compose">
                                {creatorReplyImageDrafts[comment.id] && (
                                  <div className="comment-image-draft">
                                    <img
                                      src={creatorReplyImageDrafts[comment.id]}
                                      alt="待发送附图"
                                    />
                                    <button
                                      data-action="danger" data-icon-only
                                      type="button"
                                      className="comment-image-draft-remove"
                                      aria-label="移除图片"
                                      onClick={() =>
                                        setCreatorReplyImageDrafts((prev) => {
                                          const next = { ...prev };
                                          delete next[comment.id];
                                          return next;
                                        })
                                      }
                                    >
                                      <X className="h-3.5 w-3.5" strokeWidth={2.4} />
                                    </button>
                                  </div>
                                )}
                                <div className="comment-compose-row">
                                  <label
                                    className="comment-image-upload-btn"
                                    title="上传图片"
                                  >
                                    <ImagePlus className="h-4 w-4" strokeWidth={2.2} />
                                    <input
                                      type="file"
                                      accept="image/*"
                                      hidden
                                      onChange={async (event) => {
                                        const file = event.target.files?.[0];
                                        event.target.value = '';
                                        if (!file) return;
                                        try {
                                          const dataUrl = await readCommentImageFile(file);
                                          if (!dataUrl) return;
                                          setCreatorReplyImageDrafts((prev) => ({
                                            ...prev,
                                            [comment.id]: dataUrl,
                                          }));
                                        } catch {
                                          toast('图片读取失败');
                                        }
                                      }}
                                    />
                                  </label>
                                  <textarea
                                    value={creatorReplyDrafts[comment.id] || ''}
                                    onChange={(event) =>
                                      setCreatorReplyDrafts((prev) => ({
                                        ...prev,
                                        [comment.id]: event.target.value,
                                      }))
                                    }
                                    placeholder="回复这条批注…"
                                  />
                                  <button
                                    data-action="primary"
                                    type="button"
                                    className="btn primary"
                                    disabled={
                                      !creatorReplyDrafts[comment.id]?.trim() &&
                                      !creatorReplyImageDrafts[comment.id]
                                    }
                                    onClick={() => replyToPptComment(taskId, comment.id)}
                                  >
                                    回复
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </article>
                      ))
                    ) : (
                      <div className="creator-comments-empty">
                        {creatorCommentContentType === 'visual'
                          ? '当前图片暂无审阅批注'
                          : creatorCommentContentType === 'rich-text'
                            ? '当前图文暂无审阅批注'
                            : '当前页面暂无审阅批注'}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            </Tabs.Content>}
            </Tabs.Root>
            </>
            ) : (
              <button
                type="button"
                className="context-sidebar-expand-tab"
                onClick={() => setChatPanelOpen(true)}
                title="展开对话"
                aria-label="展开对话"
              >
                <MessageSquare className="h-[18px] w-[18px]" strokeWidth={2} />
                <span className="context-sidebar-expand-label">对话</span>
              </button>
            )}
          </main>
          ) : (
          <main className="wpanel reviewer-task-main">
            {isPptDeckReview ? (
              <div className="reviewer-ppt-sidebar">
                <div className="reviewer-ppt-sidebar-head">
                  <div>
                    <strong>{activeReviewTask.title}</strong>
                    <div className="small">PPT 审阅 · {reviewPptSlides.length} 页</div>
                  </div>
                  <button data-action="quiet"
                    type="button"
                    className="btn soft"
                    onClick={() => {
                      setActiveReviewTaskId(null);
                      goToHome();
                    }}
                  >
                    返回
                  </button>
                </div>
                <div className="reviewer-ppt-thumbnails">
                  {reviewPptSlides.map((slide, index) => (
                    <button
                      key={slide.page ?? index}
                      type="button"
                      className={`reviewer-ppt-thumbnail ${reviewPptPageIndex === index ? 'active' : ''}`}
                      onClick={() => {
                        setReviewPptPageIndex(index);
                        setReviewPptNoteDraft('');
                        setReviewPptNoteImageDraft(null);
                      }}
                    >
                      <span className="reviewer-ppt-page-no">{slide.page ?? index + 1}</span>
                      <img src={slideToPreviewUrl(slide)} alt={`第 ${slide.page ?? index + 1} 页`} />
                      {(reviewPptNotes[index]?.length ?? 0) > 0 && (
                        <span className="reviewer-ppt-comment-count">{reviewPptNotes[index].length}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            ) : activeReviewTask ? (
                <div className="review-task-banner reviewer-task-banner-main">
                  <div>
                    <strong>{activeReviewTask.title}</strong>
                    <div className="small">
                      {ROLE_PROFILES[userRole].dept}审阅 · 截止 {activeReviewTask.deadline.replace('T', ' ')} · 分配人 {activeReviewTask.assignerName}
                    </div>
                  </div>
                  <div className="quick-row">
                    <button data-action="secondary"
                      type="button"
                      className="btn soft"
                      onClick={() => {
                        setActiveReviewTaskId(null);
                        goToHome();
                      }}
                    >
                      返回首页
                    </button>
                  </div>
                </div>
            ) : null}
          </main>
          )}

          <TaskCitationContext.Provider value={{ library, openMaterial: setPreviewMaterial }}>
          <WorkspaceRightPanel
            state={state}
            setState={setState}
            openDetail={openDetail}
            fillQuick={fillQuick}
            toast={toast}
            setDrawerOpen={setDrawerOpen}
            openedFile={workspacePreviewMaterial}
            onCloseOpenedFile={() => setWorkspacePreviewMaterial(null)}
            onOpenLocalFile={() => workspaceFileInputRef.current?.click()}
            generatedImages={generatedImages}
            generatedImageMeta={generatedImageMeta}
            imageReviewOrigins={imageReviewOrigins}
            imageReviewStatuses={imageReviewStatuses}
            onAcceptImageReview={acceptImageReview}
            onRejectImageReview={rejectImageReview}
            onAcceptAllImageReviews={acceptAllImageReviews}
            onRejectAllImageReviews={rejectAllImageReviews}
            topics={topics}
            copies={copies}
            scriptContent={scriptContent}
            onScriptContentChange={setScriptContent}
            teamResult={teamResult}
            videoResult={videoResult}
            pptResult={pptResult}
            pptOutline={pptOutline}
            pptOutlineChangeSummary={pptOutlineChangeSummary}
            articleOutline={articleOutline}
            onArticleOutlineChange={setArticleOutline}
            onRegenerateArticleOutline={() => setArticleOutline(WORKSPACE_MOCK_ARTICLE_OUTLINE)}
            onGenerateArticle={() => fillQuick('生成图文')}
            longImageOutline={longImageOutline}
            onLongImageOutlineChange={setLongImageOutline}
            onRegenerateLongImageOutline={() =>
              setLongImageOutline({
                ...WORKSPACE_MOCK_LONG_IMAGE_OUTLINE,
                audience: contentBrief?.audience || WORKSPACE_MOCK_LONG_IMAGE_OUTLINE.audience,
                scenario: contentBrief?.scenario || WORKSPACE_MOCK_LONG_IMAGE_OUTLINE.scenario,
              })
            }
            onGenerateLongImage={() => fillQuick('生成长图')}
            selectedLongImageTemplateId={selectedLongImageTemplateId}
            onSelectLongImageTemplate={setSelectedLongImageTemplateId}
            onSwitchLongImageTemplate={confirmLongImageTemplateSwitch}
            longImageTemplateOptions={longImageTemplateOptions}
            moreImageTemplates={moreImageTemplates}
            pptVersions={pptVersions}
            selectedPptVersionId={selectedPptVersionId}
            selectedPptTemplateId={selectedPptTemplateId}
            pptTemplateOptions={pptTemplateOptions}
            morePptTemplates={morePptTemplates}
            richTextContent={richTextContent}
            onRichTextChange={setRichTextContent}
            creatorPptPageIndex={creatorPptPageIndex}
            pptPageVersionEpoch={pptPageVersionEpoch}
            onCreatorPptPageChange={handleCreatorPptPageChange}
            onReorderCreatorPptSlides={handleReorderCreatorPptSlides}
            onAddCreatorPptSlide={handleAddCreatorPptSlide}
            onDeleteCreatorPptSlide={handleDeleteCreatorPptSlide}
            pageModificationTasks={currentPageModificationTasks}
            imageModificationTasks={visualModificationTasks}
            imagePageVersionEpoch={imagePageVersionEpoch}
            onSpeakerNotesChange={handleSpeakerNotesChange}
            onRestorePageVersion={restorePageVersionFromTask}
            onRestoreImageVersion={restoreImageVersionFromTask}
            creatorPptComments={creatorPptComments.map(({ comment }) => comment)}
            workspaceElementId={workspaceElementSel?.elementId ?? null}
            onWorkspaceElementSelect={handleWorkspaceElementSelect}
            onSelectPptTemplate={setSelectedPptTemplateId}
            onPptOutlineChange={setPptOutline}
            onRollbackPptSlides={(slides) => {
              setPptResult((prev) => (prev ? { ...prev, slides } : prev));
              setPptVersions((prev) =>
                prev.map((version) =>
                  version.id === selectedPptVersionId ? { ...version, slides } : version
                )
              );
            }}
            onDiscardPptPageVersions={() => {
              setModificationTasks((prev) => prev.filter((task) => !task.slideSnapshot));
              setPptPageVersionEpoch((value) => value + 1);
              setWorkspaceElementSel(null);
            }}
            onConfirmPptDesigns={confirmPptDesigns}
            onRegeneratePptOutline={regeneratePptOutline}
            isGenerating={isGenerating}
            onSelectPptVersion={selectPptVersion}
            onStartPptFlow={() => startPptFlow()}
            insightSummary={insightSummary}
            topicInsightReportText={topicInsightReportText}
            selectedTopics={selectedTopics}
            setSelectedTopics={setSelectedTopics}
            copyCountPerTopic={copyCountPerTopic}
            setCopyCountPerTopic={setCopyCountPerTopic}
            selectedCopies={selectedCopies}
            setSelectedCopies={setSelectedCopies}
            selectedImages={selectedImages}
            setSelectedImages={setSelectedImages}
            setEditingCopy={setEditingCopy}
            setShowCopyEditModal={setShowCopyEditModal}
            teamModificationInProgress={teamModificationInProgress}
            runCopy={runCopy}
            runInsight={runInsight}
            runTopicInsightAgent={runTopicInsightAgent}
            expandTopics={expandTopics}
            hotInsightReport={hotInsightReport}
            recommendedTopics={recommendedTopics}
            literatureResults={literatureResults}
            literatureSearching={literatureSearching}
            addedLiteratureIds={addedLiteratureIds}
            onAddLiteratureToTask={addLiteratureToTask}
            onResearchLiterature={() => {
              setLiteratureSearching(true);
              window.setTimeout(() => {
                const query =
                  (state.active === 'ppt-outline' ? stageLiteratureQuery() : '') ||
                  literatureQueryFromPage() || getRecentUserContext('重新检索文献');
                runLiteratureSearch(query, { reshuffle: true, silent: true });
                setLiteratureSearching(false);
                toast('已重新检索文献');
              }, 480);
            }}
            literatureRecommendOpen={literatureRecommendOpen}
            onCloseLiteratureRecommend={() => setLiteratureRecommendOpen(false)}
            contentBrief={contentBrief}
            onContentBriefChange={(next) => {
              setContentBrief(next);
              syncBriefToLibrary(next);
            }}
            storylineContent={storylineContent}
            onStorylineChange={setStorylineContent}
            brand={currentBrand}
            meetingMaterials={meetingMaterials}
            onGenerateMeetingKv={generateMeetingKv}
            onUseUploadedMeetingKv={useUploadedMeetingKv}
            onActivateMeetingKv={activateMeetingKv}
            onConfirmMeetingKv={confirmMeetingKv}
            onConfirmMeetingKvAndOpenTemplateBrief={confirmMeetingKvAndOpenTemplateBrief}
            onOpenMeetingTemplateBrief={openMeetingTemplateBrief}
            posterPlanB={posterPlanB}
            onPosterPlanBChange={(next) => setPosterPlanB(syncPosterPlanBForm(next))}
            onGeneratePosterPlanBKv={generatePosterPlanBKv}
            onUseUploadedPosterPlanBKv={useUploadedPosterPlanBKv}
            onActivatePosterPlanBKv={activatePosterPlanBKv}
            onConfirmPosterPlanBKv={confirmPosterPlanBKv}
            onConfirmPosterPlanBKvAndOpenList={confirmPosterPlanBKvAndOpenList}
            onGeneratePosterPlanB={generatePosterPlanB}
            onOpenPosterPlanBResult={openPosterPlanBResult}
            onOpenPosterPlanBMainKv={openPosterPlanBMainKv}
            onOpenPosterPlanBList={openPosterPlanBList}
            onStartNewPosterPlanB={startNewPosterPlanB}
            onOpenPosterPlanBTeamReview={openPosterPlanBTeamReview}
            onSubmitPosterPlanBVeeva={submitPosterPlanBToVeeva}
            onConfirmPosterPlanBVeeva={confirmPosterPlanBVeeva}
            posterPlanC={posterPlanC}
            onPosterPlanCChange={setPosterPlanC}
            onStartPosterPlanCKvRoute={startPosterPlanCKvRoute}
            onStartPosterPlanCDirectRoute={startPosterPlanCDirectRoute}
            onGeneratePosterPlanC={generatePosterPlanC}
            onOpenPosterPlanCResult={openPosterPlanCResult}
            onOpenPosterPlanCMainKv={openPosterPlanCMainKv}
            onOpenPosterPlanCList={openPosterPlanCList}
            onStartNewPosterPlanC={startNewPosterPlanC}
            onOpenPosterPlanCTeamReview={openPosterPlanCTeamReview}
            onSubmitPosterPlanCVeeva={submitPosterPlanCToVeeva}
            onConfirmPosterPlanCVeeva={confirmPosterPlanCVeeva}
            imageStudio={imageStudio}
            onSelectImageStudioProduct={selectImageStudioProduct}
            onCloseImageStudioProduct={closeImageStudioProduct}
            onImageStudioChange={patchImageStudio}
            posterWorkspaceActions={posterWorkspaceActions}
            onPosterStudioRegenerate={regeneratePosterProduct}
            onPosterStudioResize={resizePosterProduct}
            onPosterStudioExpand={expandPosterProduct}
            onPosterStudioRetry={retryPosterProduct}
            onPosterStudioDrop={addPosterProductToCanvas}
            onPosterStudioManualEdit={openPosterStudioManualEditor}
            onPosterStudioRename={renamePosterProduct}
            onPosterStudioBrushChange={(productId, active, bounds) =>
              patchImageStudio((prev) => ({ ...prev, brushProductId: active ? productId : prev.brushProductId === productId ? null : prev.brushProductId, brushBounds: active ? bounds : prev.brushProductId === productId ? undefined : prev.brushBounds }))
            }
            posterBrushClearToken={brushClearToken}
            onPosterStudioSyncCanva={syncPosterCanvaResult}
            onPosterStudioBeforeRemove={(productIds) =>
              guardPosterManualEdit(productIds, () => {
                setDrawerOpen(false);
                setPosterEditorDirty(false);
                posterEditorDirtyRef.current = false;
              })
            }
            videoStudio={videoStudio}
            onVideoStudioAction={applyVideoStudioAction}
            aiVideoFocus={aiVideoFocus}
            onAiVideoFocus={setAiVideoFocus}
            onExitVideoStudio={goToHome}
            onExportVideoStudio={() => toast('已开始导出视频（演示）')}
            onAiVideoClipsChange={publishAiVideoClips}
            onBindAiVideoStudio={bindAiVideoStudio}
            meetingInfoDraft={meetingInfoDraft}
            onMeetingMaterialsChange={setMeetingMaterials}
            onMeetingInfoDraftChange={setMeetingInfoDraft}
            onAddMeetingSession={() => openMeetingInfoForm()}
            onCreateMeetingSession={createMeetingSession}
            onApplyMeetingInfo={applyMeetingInfoToCurrent}
            onOpenMeetingTemplates={openMeetingTemplates}
            onOpenMeetingSessions={openMeetingSessions}
            onRefreshMeetingMaterials={() => setMeetingTemplateRefreshConfirmOpen(true)}
            onRegenerateCurrentMeetingArtifact={regenerateCurrentMeetingArtifact}
            onImportLocalPpt={() => pptImportInputRef.current?.click()}
            taskTitle={taskTitle}
            selectedProduct={selectedProduct}
            entryContext={entryContext}
            flowEntry={flowEntry}
            previewedImageAssetKey={previewedImageAssetKey}
            hasConferenceKv={hasVisualAsset('kv')}
            hasConferencePoster={hasVisualAsset('poster')}
            hasConferenceMobile={hasVisualAsset('mobile')}
            onImportLocalPoster={() => posterImportInputRef.current?.click()}
            onSelectFlowStep={(step) => {
              if (step.id === 'submit' && entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT') {
                runSubmit({ skipUserMsg: true, navigation: true });
                return;
              }
              if (step.id === 'team') {
                if (entryContext?.source === 'more') {
                  applyVideoStudioAction({ type: 'startTeamReview' });
                  return;
                }
                if (entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT' &&
                    reviewTasks.some((task) => task.sessionId === currentSessionId && task.contentType === 'ppt')) {
                  addTab('team');
                  return;
                }
                if (
                  (flowEntry === 'posterPlanB' ||
                    entryContext?.source === 'poster-plan-b') &&
                  posterPlanB.currentRequestId
                ) {
                  const current = posterPlanB.requests.find(
                    (request) => request.id === posterPlanB.currentRequestId
                  );
                  if (
                    current?.posterUrl &&
                    (current.teamReviewStatus === 'pending' ||
                      current.teamReviewStatus === 'completed' ||
                      current.phase === 'team')
                  ) {
                    setPosterPlanB((prev) => ({ ...prev, currentRequestId: current.id }));
                    setState((prev) => ({
                      ...prev,
                      tabs: prev.tabs.includes('team') ? prev.tabs : [...prev.tabs, 'team'],
                      active: 'team',
                      team: true,
                    }));
                    return;
                  }
                  openPosterPlanBTeamReview(posterPlanB.currentRequestId);
                  return;
                }
                if (
                  (flowEntry === 'posterPlanCKv' ||
                    flowEntry === 'posterPlanCDirect' ||
                    entryContext?.source === 'poster-plan-c' ||
                    posterPlanC.route !== 'pending') &&
                  posterPlanC.currentRequestId
                ) {
                  openPosterPlanCTeamReview(posterPlanC.currentRequestId);
                  return;
                }
                const type: TeamContentType =
                  flowEntry === 'conferencePoster' ||
                  flowEntry === 'posterPlanB' ||
                  flowEntry === 'posterPlanCKv' ||
                  flowEntry === 'posterPlanCDirect' ||
                  flowEntry === 'visual' ||
                  flowEntry === 'longImageOutline' ||
                  entryContext?.source === 'poster' ||
                  entryContext?.source === 'poster-plan-b'
                  || entryContext?.source === 'poster-plan-c' ||
                  posterPlanC.route !== 'pending'
                    ? 'visual'
                    : flowEntry === 'articleOutline'
                      ? 'rich-text'
                      : flowEntry === 'video'
                        ? 'video'
                        : flowEntry === 'ppt' || flowEntry === 'outline' || flowEntry === 'insight'
                          ? 'ppt'
                          : flowEntry === 'script' || flowEntry === 'copy'
                            ? 'copy'
                            : resolveTeamReviewType('', state.active);
                openTeamReview(type);
                return;
              }
              if (flowEntry === 'script' && step.id === 'copy') {
                if (!scriptContent.trim()) {
                  toast('请先输入「生成话术」');
                  return;
                }
                addTab('copy');
                return;
              }
              if (entryContext?.source === 'more' || flowEntry === 'video') {
                if (entryContext?.source === 'more') {
                  if (step.id === 'create') {
                    setState((prev) => ({ ...prev, active: null }));
                    return;
                  }
                  const viewMap = {
                    videoBrief: 'brief',
                    videoHero: 'hero',
                    videoStoryboard: 'storyboard',
                    videoFrames: 'frames',
                    video: videoStudio.finalReady ? 'final' : 'clips',
                    team: 'team',
                    submit: 'submit',
                  } as const;
                  const view = viewMap[step.id as keyof typeof viewMap];
                  if (view) {
                    applyVideoStudioAction({ type: 'goto', view });
                    return;
                  }
                }
              }
              if (flowEntry === 'posterPlanB' || entryContext?.source === 'poster-plan-b') {
                if (step.id === 'create') {
                  setState((prev) => ({ ...prev, active: null }));
                  setWorkspacePreviewMaterial(null);
                  return;
                }
                if (step.id === 'brief') {
                  startTaskProposal();
                  return;
                }
                if (step.id === 'kv') {
                  const candidateId =
                    posterPlanB.activeKvCandidateId || posterPlanB.selectedKvId;
                  if (!candidateId) {
                    toast('请先完成提案并生成主KV方案');
                    return;
                  }
                  activatePosterPlanBKv(candidateId);
                  return;
                }
                if (step.id === 'posterBrief') {
                  const current = posterPlanB.requests.find(
                    (request) => request.id === posterPlanB.currentRequestId
                  );
                  if (!current) {
                    toast('请先在左侧新增海报');
                    return;
                  }
                  openPosterPlanBForm(current.id);
                  return;
                }
                if (step.id === 'poster') {
                  const current =
                    posterPlanB.requests.find(
                      (request) => request.id === posterPlanB.currentRequestId
                    ) || posterPlanB.requests.at(-1);
                  if (!current?.posterUrl) {
                    toast('请先填写海报信息并生成海报');
                    if (current) openPosterPlanBForm(current.id);
                    return;
                  }
                  openPosterPlanBResult(current.id);
                  return;
                }
                if (step.id === 'submit') {
                  const current = posterPlanB.requests.find(
                    (request) => request.id === posterPlanB.currentRequestId
                  );
                  if (!current?.posterUrl) {
                    toast('请先生成海报');
                    return;
                  }
                  if (current.veevaStatus === 'prepared' || current.veevaStatus === 'submitted') {
                    setPosterPlanB((prev) => ({ ...prev, currentRequestId: current.id }));
                    setState((prev) => ({ ...prev, submit: true, active: 'submit' }));
                    return;
                  }
                  submitPosterPlanBToVeeva(current.id);
                  return;
                }
              }
              if (
                flowEntry === 'posterPlanCKv' ||
                flowEntry === 'posterPlanCDirect' ||
                entryContext?.source === 'poster-plan-c' ||
                posterPlanC.route !== 'pending'
              ) {
                if (step.id === 'create') {
                  setState((prev) => ({ ...prev, active: null }));
                  setWorkspacePreviewMaterial(null);
                  return;
                }
                if (step.id === 'brief') {
                  startTaskProposal();
                  return;
                }
                if (step.id === 'kv') {
                  if (!posterPlanC.mainKvUrl) {
                    toast('请先选择并生成主KV路线');
                    return;
                  }
                  openPosterPlanCMainKv();
                  return;
                }
                if (step.id === 'posterBrief') {
                  openPosterPlanCList();
                  return;
                }
                if (step.id === 'poster') {
                  const current =
                    posterPlanC.requests.find(
                      (request) => request.id === posterPlanC.currentRequestId
                    ) || posterPlanC.requests.at(-1);
                  if (!current) {
                    toast('请先在列表中新增海报/图片');
                    openPosterPlanCList();
                    return;
                  }
                  openPosterPlanCResult(current.id);
                  return;
                }
              }
              if (flowEntry === 'conferencePoster' || entryContext?.source === 'poster') {
                if (step.id === 'create') {
                  setState((prev) => ({ ...prev, active: null }));
                  setWorkspacePreviewMaterial(null);
                  return;
                }
                if (step.id === 'brief') {
                  startTaskProposal();
                  return;
                }
                if (step.id === 'kv') {
                  const candidateId =
                    meetingMaterials.activeKvCandidateId || meetingMaterials.selectedKvId;
                  if (!candidateId) {
                    toast('请先完成提案并生成主KV方案');
                    return;
                  }
                  activateMeetingKv(candidateId);
                  return;
                }
                if (step.id === 'meetingTemplates') {
                  if (!meetingMaterials.templatesReady) {
                    toast('请先输入「生成会议模板」');
                    return;
                  }
                  openMeetingTemplates(meetingMaterials.templateTab);
                  return;
                }
                if (step.id === 'meetingInfo') {
                  const session =
                    currentMeetingSession(meetingMaterials) ||
                    meetingMaterials.sessions[meetingMaterials.sessions.length - 1];
                  if (session) openMeetingInfoForm(session.id);
                  else beginMeetingInfoForm();
                  return;
                }
                if (step.id === 'sessionMaterials') {
                  const session =
                    currentMeetingSession(meetingMaterials) ||
                    meetingMaterials.sessions[meetingMaterials.sessions.length - 1];
                  if (!session || !session.infoParsed || !session.info) {
                    if (session) openMeetingInfoForm(session.id);
                    else beginMeetingInfoForm();
                    toast('尚未上传会议信息');
                    return;
                  }
                  const kind =
                    meetingMaterials.outputKind ||
                    (session.posterReady && !session.pptReady
                      ? 'poster'
                      : session.pptReady && !session.posterReady
                        ? 'ppt'
                        : null);
                  if (!kind) {
                    openMeetingInfoForm(session.id);
                    toast('请先选择生成会议海报或生成串场幻灯');
                    return;
                  }
                  openMeetingSessions({ tab: kind });
                  return;
                }
              }
              if (step.id === 'storyline') {
                if (omitsStoryline(flowEntry, entryContext?.source)) {
                  toast(skippedFlowMessage(flowEntry, entryContext?.source, 'storyline'));
                  return;
                }
                openStoryline();
                return;
              }
              if (!step.tab) {
                setState((prev) => ({ ...prev, active: null }));
                return;
              }
              if (
                step.id === 'ppt' &&
                deckCreateMode !== 'edit' &&
                !contentBrief &&
                !pptOutline &&
                !omitsBriefLiterature(flowEntry, entryContext?.source)
              ) {
                toast('从 0 到 1 生成 PPT 前，请先完成任务提案与大纲');
              }
              addTab(step.tab);
            }}
            onUploadBrief={uploadBriefFiles}
            targetMaterials={library
              .filter((item) => item.cat === '目标解读材料' && item.fileName && (item.referenced ?? item.def))
              .map((item) => ({
                id: item.id,
                name: item.fileName || item.title,
                pending: uploadingMaterials.some((entry) => entry.id === item.id),
              }))}
            onUploadTargetMaterials={
              entryContext?.source === 'evidence' ? uploadTargetInterpretationFiles : undefined
            }
            onRemoveTargetMaterial={removeTargetInterpretationMaterial}
            onFillTaskProposal={startTaskProposal}
            onApplyPromoScenario={applyPromoScenario}
            onOpenVisualReference={() => openMaterialPicker('workspace', '视觉参考')}
            onOpenAddEvidenceMaterial={() => {
              setPickerTarget('workspace');
              setPickerCat(entryContext?.source === 'case' ? '病例素材' : '目标解读材料');
              setPickerMode('reference');
              setPickerOpen(true);
            }}
            onGenerateEvidenceOutline={generateOutlineFromEvidenceBrief}
            onOpenInsightStep={openInsightWorkspace}
            onOpenReferenceMaterials={openReferenceMaterials}
            onGenerateInsightReport={runTopicInsightReport}
            onRecommendLiterature={() =>
              openPageLiteratureRecommend(stageLiteratureQuery().trim() || literatureQueryFromPage() || '相关文献推荐')
            }
            onRecommendPageLiterature={openPageLiteratureRecommend}
            onOpenStoryline={openStoryline}
            generationLangs={generationLangs}
            onGenerationLangChange={chooseGenerationLang}
            onDownloadInsightReport={() => {
              if (!hotInsightReport) {
                toast('暂无洞察报告可下载');
                return;
              }
              downloadInsightReport(hotInsightReport, taskTitle);
              toast('洞察报告已开始下载');
            }}
            onStartVisualFlow={() => startVisualFlow(getRecentUserContext('基于所选话题生成图片'), { skipUserMsg: true })}
            onOpenImageEditor={openImageEditor}
            onOpenMeetingCanvasEditor={openMeetingCanvasEditor}
            onOpenTeamReview={openTeamReview}
            videoVersions={videoVersions}
            selectedVideoVersionId={selectedVideoVersionId}
            selectedVideoIds={selectedVideoIds}
            draggingVideoId={draggingVideoId}
            onSelectVideoVersion={selectVideoVersion}
            onOpenVideoScriptEditor={openVideoScriptEditor}
            onRegenerateVideoVersion={regenerateSingleVideoVersion}
            onToggleVideoSelection={toggleVideoSelection}
            onVideoDragStart={setDraggingVideoId}
            onVideoDrop={reorderVideoVersion}
            onExportMergedVideos={exportMergedVideos}
            userRole={userRole}
            reviewerMode={reviewFocusMode}
            reviewContentType={activeReviewTask?.contentType}
            reviewerPptPageIndex={reviewPptPageIndex}
            onCompletePptReview={reviewFocusMode && isPptDeckReview ? completeReviewTask : undefined}
            reviewerAllowedTabs={reviewerAllowedTabs}
            posterPlaceholder={posterData}
            onSavePptOutlineReview={savePptOutlineReview}
            copyRevisions={copyRevisions}
            copyRevisionBase={copyRevisionBase}
            onSaveCopyReview={saveCopyReview}
            onOpenPptSlideEditor={openPptSlideEditor}
            sessionReviewTasks={reviewTasks.filter((task) => task.sessionId === currentSessionId)}
            referenceMaterials={workspaceLibrary}
            previewOpen={previewPanelOpen}
            onTogglePreview={() => setPreviewPanelOpen((open) => !open)}
            intakePreview={composerIntake}
            flowSteps={composerFlowSteps}
            preferContentBrief={composerScene != null}
            deckCreateMode={deckCreateMode}
            onDeckCreateModeChange={handleDeckCreateModeChange}
            onOpenExistingPpt={handleCreationFileSelected}
          />
          </TaskCitationContext.Provider>
          <WorkspaceContextResize
            active={showContextResize}
            layoutKey={`${contextPanelWidth ?? 'auto'}-${chatPanelWidth ?? 'auto'}-${previewChatSwapped}-${previewPanelOpen}-${chatPanelOpen}-${contextPanelOpen}`}
            chatWidth={chatPanelWidth}
            swapped={previewChatSwapped}
            previewCollapsed={!previewPanelOpen}
            chatCollapsed={!chatPanelOpen}
            onWidthChange={setContextPanelWidth}
          />
          <WorkspacePaneSplit
            active={showWorkspaceSplit}
            swapped={previewChatSwapped}
            contextWidth={workspaceContextOpen ? contextPanelWidth : null}
            layoutKey={`${previewChatSwapped}-${chatPanelWidth ?? 'auto'}-${contextPanelWidth ?? 'auto'}-${workspaceContextOpen}-${workspaceTwoPane}-${contextPanelOpen}-${chatPanelOpen}-${previewPanelOpen}`}
            onSwap={swapPreviewAndChat}
            onWidthChange={setChatPanelWidth}
          />
          {reviewFocusMode &&
            activeReviewTask &&
            isCommentableContentType(activeReviewTask.contentType) && (
            <aside className="wpanel reviewer-ppt-comments-panel">
              <div className="reviewer-ppt-comments-panel-head">
                <strong>批注</strong>
                <span>
                  {isPptOutlineReviewTask(activeReviewTask)
                    ? '页面大纲'
                    : activeReviewTask.contentType === 'ppt'
                      ? `第 ${reviewPptSlides[reviewPptPageIndex]?.page ?? reviewPptPageIndex + 1} 页`
                      : TEAM_CONTENT_LABELS[activeReviewTask.contentType]}
                </span>
              </div>
              <div className="reviewer-ppt-comment-list reviewer-ppt-comment-list-expanded">
                {(reviewPptNotes[
                  activeReviewTask.contentType === 'ppt' ? reviewPptPageIndex : 0
                ] || []).length > 0 ? (
                  (reviewPptNotes[
                    activeReviewTask.contentType === 'ppt' ? reviewPptPageIndex : 0
                  ] || []).map((note) => (
                    <div key={note.id} className="reviewer-ppt-comment">
                      <strong>{note.authorName}</strong>
                      {note.content ? <span>{note.content}</span> : null}
                      {note.imageUrl && (
                        <a
                          className="comment-attach-image-link"
                          href={note.imageUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={note.imageUrl}
                            alt="批注附图"
                            className="comment-attach-image"
                          />
                        </a>
                      )}
                      {(note.replies || []).map((reply) => (
                        <div
                          key={reply.id}
                          className={`reviewer-ppt-comment-reply ${
                            reply.authorRole === 'ops' ? 'reply-ops' : 'reply-reviewer'
                          }`}
                        >
                          <strong>{reply.authorName} 回复</strong>
                          {reply.content ? <span>{reply.content}</span> : null}
                          {reply.imageUrl && (
                            <a
                              className="comment-attach-image-link"
                              href={reply.imageUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <img
                                src={reply.imageUrl}
                                alt="回复附图"
                                className="comment-attach-image"
                              />
                            </a>
                          )}
                        </div>
                      ))}
                      {(note.replies || []).some((reply) => reply.authorRole === 'ops') && (
                        <div className="reviewer-comment-reply-compose">
                          {reviewerReplyImageDrafts[note.id] && (
                            <div className="comment-image-draft">
                              <img src={reviewerReplyImageDrafts[note.id]} alt="待发送附图" />
                              <button
                                type="button"
                                className="comment-image-draft-remove"
                                aria-label="移除图片"
                                onClick={() =>
                                  setReviewerReplyImageDrafts((prev) => {
                                    const next = { ...prev };
                                    delete next[note.id];
                                    return next;
                                  })
                                }
                              >
                                <X className="h-3.5 w-3.5" strokeWidth={2.4} />
                              </button>
                            </div>
                          )}
                          <div className="comment-compose-row">
                            <label className="comment-image-upload-btn" title="上传图片">
                              <ImagePlus className="h-4 w-4" strokeWidth={2.2} />
                              <input
                                type="file"
                                accept="image/*"
                                hidden
                                onChange={async (event) => {
                                  const file = event.target.files?.[0];
                                  event.target.value = '';
                                  if (!file) return;
                                  try {
                                    const dataUrl = await readCommentImageFile(file);
                                    if (!dataUrl) return;
                                    setReviewerReplyImageDrafts((prev) => ({
                                      ...prev,
                                      [note.id]: dataUrl,
                                    }));
                                  } catch {
                                    toast('图片读取失败');
                                  }
                                }}
                              />
                            </label>
                            <textarea
                              value={reviewerReplyDrafts[note.id] || ''}
                              onChange={(event) =>
                                setReviewerReplyDrafts((prev) => ({
                                  ...prev,
                                  [note.id]: event.target.value,
                                }))
                              }
                              placeholder="回复内容创作者…"
                            />
                            <button
                              type="button"
                              className="btn primary"
                              disabled={
                                !reviewerReplyDrafts[note.id]?.trim() &&
                                !reviewerReplyImageDrafts[note.id]
                              }
                              onClick={() => replyToCreatorAsReviewer(note.id)}
                            >
                              回复
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="reviewer-ppt-comments-empty">
                    {activeReviewTask.contentType === 'visual'
                      ? '当前图片暂无批注'
                      : activeReviewTask.contentType === 'rich-text'
                        ? '当前图文暂无批注'
                        : '当前页面暂无批注'}
                  </div>
                )}
              </div>
              <div className="reviewer-ppt-comment-compose">
                {reviewPptNoteImageDraft && (
                  <div className="comment-image-draft">
                    <img src={reviewPptNoteImageDraft} alt="待发送附图" />
                    <button
                      type="button"
                      className="comment-image-draft-remove"
                      aria-label="移除图片"
                      onClick={() => setReviewPptNoteImageDraft(null)}
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={2.4} />
                    </button>
                  </div>
                )}
                <div className="comment-compose-row">
                  <label className="comment-image-upload-btn" title="上传图片">
                    <ImagePlus className="h-4 w-4" strokeWidth={2.2} />
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (!file) return;
                        try {
                          const dataUrl = await readCommentImageFile(file);
                          if (!dataUrl) return;
                          setReviewPptNoteImageDraft(dataUrl);
                        } catch {
                          toast('图片读取失败');
                        }
                      }}
                    />
                  </label>
                  <textarea
                    className="reviewer-ppt-comment-input"
                    value={reviewPptNoteDraft}
                    onChange={(event) => setReviewPptNoteDraft(event.target.value)}
                    placeholder={
                      activeReviewTask.contentType === 'visual'
                        ? '针对当前图片添加批注…'
                        : activeReviewTask.contentType === 'rich-text'
                          ? '针对当前图文添加批注…'
                          : '针对当前页面添加批注…'
                    }
                  />
                  <button
                    type="button"
                    className="btn primary reviewer-ppt-comment-submit"
                    disabled={!reviewPptNoteDraft.trim() && !reviewPptNoteImageDraft}
                    onClick={() => {
                      const content = reviewPptNoteDraft.trim();
                      const imageUrl = reviewPptNoteImageDraft || undefined;
                      if ((!content && !imageUrl) || !activeReviewTaskId) return;
                      const task = getReviewTask(activeReviewTaskId);
                      if (!task) return;
                      const isPaged = activeReviewTask.contentType === 'ppt';
                      const pageIndex = isPaged ? reviewPptPageIndex : 0;
                      const now = Date.now();
                      const note: PptReviewComment = {
                        id: `ppt_comment_${now}_${Math.random().toString(36).slice(2, 8)}`,
                        pageIndex,
                        pageNumber: isPaged
                          ? reviewPptSlides[reviewPptPageIndex]?.page ?? reviewPptPageIndex + 1
                          : 1,
                        authorRole: userRole,
                        authorName: ROLE_PROFILES[userRole].name,
                        content,
                        imageUrl,
                        createdAt: now,
                        replies: [],
                      };
                      const nextComments = [...(task.pptComments || []), note];
                      upsertReviewTask({
                        ...task,
                        status: 'in_progress',
                        pptComments: nextComments,
                      });
                      setReviewPptNotes((prev) => ({
                        ...prev,
                        [pageIndex]: [...(prev[pageIndex] || []), note],
                      }));
                      setReviewPptNoteDraft('');
                      setReviewPptNoteImageDraft(null);
                      refreshReviewTasks();
                      toast('批注已添加');
                    }}
                  >
                    添加批注
                  </button>
                </div>
              </div>
            </aside>
          )}
        </WorkspaceSurface>
      </DeferredScreen>

      {/* Visual Editor Drawer — portal 避免审阅模式下被 .screen overflow 裁切 */}
      {createPortal(
        <div
          className={`drawer ${drawerOpen && editorSrc ? 'open' : ''} ${
            reviewFocusMode ? 'reviewer-editor-drawer' : ''
          }`}
        >
          {drawerOpen && editorSrc && (
            <>
              <div className="drawer-editor-toolbar">
                {editorTarget?.kind !== 'ppt-slide' &&
                editorTarget?.kind !== 'meeting-ppt' &&
                editorTarget?.kind !== 'image-studio' ? (
                  <button type="button" className="btn soft" onClick={handleEditorExport}>
                    导出 PNG
                  </button>
                ) : null}
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    if (editorTarget?.kind === 'image-studio' && posterEditorDirtyRef.current) {
                      posterUnsavedActionRef.current = () => {
                        setDrawerOpen(false);
                        setPosterEditorDirty(false);
                        posterEditorDirtyRef.current = false;
                      };
                      setPosterUnsavedOpen(true);
                      return;
                    }
                    setDrawerOpen(false);
                  }}
                >
                  关闭
                </button>
              </div>
              <Suspense fallback={<p className="small" role="status">正在加载编辑器…</p>}>
              <VisualEditor
                imageSrc={editorSrc}
                initialSvg={editorSvg}
                onClose={() => {
                  setDrawerOpen(false);
                  setPosterEditorDirty(false);
                  posterEditorDirtyRef.current = false;
                }}
                onUpdate={handleEditorUpdate}
                onDirtyChange={(dirty) => {
                  posterEditorDirtyRef.current = dirty;
                  setPosterEditorDirty(dirty);
                }}
                onGenerate={async (params) => {
                  setIsGenerating(true);
                  try {
                    return await handleEditorGenerate(params);
                  } finally {
                    setIsGenerating(false);
                  }
                }}
                isGenerating={isGenerating}
                allowBrush={editorTarget?.kind === 'image'}
                allowShapes={
                  editorTarget?.kind === 'image' || editorTarget?.kind === 'poster-plan-b'
                }
                showImageMagicWand={
                  editorTarget?.kind === 'ppt-slide' ||
                  editorTarget?.kind === 'meeting-ppt' ||
                  editorTarget?.kind === 'image-studio'
                }
                saveLabel={editorTarget?.kind === 'image-studio' ? '完成编辑' : undefined}
                skipSaveIfClean={editorTarget?.kind === 'image-studio'}
              />
              </Suspense>
            </>
          )}
        </div>,
        document.body
      )}

      <input
        ref={workspaceFileInputRef}
        type="file"
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) handleCreationFileSelected(file);
          event.currentTarget.value = '';
        }}
      />
      <input
        ref={homePromoFileInputRef}
        type="file"
        className="hidden"
        multiple
        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,.md,.png,.jpg,.jpeg,.webp,.svg"
        aria-hidden
        tabIndex={-1}
        onChange={async (event) => {
          const files = Array.from(event.currentTarget.files || []);
          event.currentTarget.value = '';
          if (!files.length) return;
          homePromoAttachRef.current = true;
          const items: PickedMaterial[] = [];
          for (const file of files) {
            const preview = await readFileForPreview(file);
            items.push({
              title: file.name,
              meta: `本地上传 · ${(file.size / 1024).toFixed(0)}KB · 已解析`,
              cat: '参考知识',
              cms: false,
              fileName: file.name,
              ...preview,
            });
          }
          handleMaterialsPicked(items);
        }}
      />
      <input
        ref={pptImportInputRef}
        type="file"
        className="hidden"
        accept=".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
        aria-hidden
        tabIndex={-1}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) importLocalPptVersion(file);
          event.currentTarget.value = '';
        }}
      />
      <input
        ref={posterImportInputRef}
        type="file"
        className="hidden"
        accept=".png,.jpg,.jpeg,.webp,.svg,.psd,.ppt,.pptx,image/*"
        aria-hidden
        tabIndex={-1}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) importLocalPosterVersion(file);
          event.currentTarget.value = '';
        }}
      />

      {batchLayers && batchLayers.task === posterTaskId && (
        <PosterLayerEditor
          key={batchLayers.task}
          product={batchLayers.products[0]} batchProducts={batchLayers.products}
          brand={selectedProduct} task={batchLayers.task} initialTool="none"
          onSave={(blob) => savePosterEdits([{ product: batchLayers.products[0], blob }])}
          onSaveBatch={edits => savePosterEdits(edits)}
          onClose={() => setBatchLayers(null)}
        />
      )}
      {posterTaskId && posterFavoriteTask === posterTaskId && <PosterFavoritePicker
        items={library}
        addedIds={new Set([
          ...pendingPosterFiles,
          ...imageStudio.inputs.filter(input => imageStudio.roundInputIds.includes(input.id)),
        ].flatMap(input => input.favoriteId == null ? [] : [input.favoriteId]))}
        onClose={() => setPosterFavoriteTask(null)}
        onConfirm={files => {
          if (posterSession.current !== posterTaskId) return;
          posterUploads.add(files);
          setPosterFavoriteTask(null);
        }}
      />}
      {posterBrandPickerOpen && <PosterBrandAssetPickerDialog
        open={posterBrandPickerOpen}
        product={selectedProduct}
        selectedIds={imageStudio.inputs.filter((input) => input.kind === 'brand-element' && imageStudio.roundInputIds.includes(input.id)).map((input) => input.id)}
        onClose={() => setPosterBrandPickerOpen(false)}
        onConfirm={(elements) => {
          patchImageStudio((prev) => {
            const historical = prev.inputs.filter((input) => input.kind !== 'brand-element' || input.used);
            const byId = new Map(historical.map((input) => [input.id, input]));
            elements.forEach((element) => byId.set(element.id, { ...element, used: byId.get(element.id)?.used }));
            const oldBrandIds = new Set(prev.inputs.filter((input) => input.kind === 'brand-element').map((input) => input.id));
            return { ...prev, inputs: [...byId.values()], roundInputIds: [...prev.roundInputIds.filter((id) => !oldBrandIds.has(id)), ...elements.map((element) => element.id)] };
          });
          setPosterBrandPickerOpen(false);
        }}
      />}
      {posterBrandGuidelinesOpen && <PosterBrandGuidelinesDialog open={posterBrandGuidelinesOpen} product={selectedProduct} onClose={() => setPosterBrandGuidelinesOpen(false)} />}
      <ProductPickerModal
        open={productPickerOpen}
        posterMode={entryContext?.source === 'insight'}
        onConfirm={confirmTaskProduct}
        onCancel={cancelTaskProduct}
      />
      <AddMeetingSessionModal
        open={addMeetingSessionOpen}
        onClose={() => setAddMeetingSessionOpen(false)}
        onCreate={createMeetingSession}
      />
      <ConfirmModal
        open={Boolean(meetingReuploadConfirm)}
        danger
        title="重新生成会议物料"
        message={
          meetingReuploadConfirm?.templateChanged
            ? '会议信息已上传，会议模板也已更新。要用最新模板和会议信息重新生成海报与串场 PPT 吗？当前物料上的手动修改会被覆盖。'
            : '会议信息已上传。要按新信息重新生成海报与串场 PPT 吗？当前物料上的手动修改会被覆盖。'
        }
        confirmLabel="重新生成物料"
        cancelLabel="保留当前物料"
        onConfirm={regenerateMeetingOutputs}
        onCancel={() => setMeetingReuploadConfirm(null)}
      />
      <ConfirmModal
        open={meetingTemplateRefreshConfirmOpen}
        danger
        title="重新生成待更新物料"
        message="将用最新会议模板和各场次最新会议信息，重新生成所有待更新的海报与串场 PPT。这些物料上的手动修改会被覆盖。"
        confirmLabel="重新生成全部"
        cancelLabel="保留当前物料"
        onConfirm={regenerateAllOutdatedMeetingMaterials}
        onCancel={() => setMeetingTemplateRefreshConfirmOpen(false)}
      />
      <ConfirmModal
        open={pptEvidenceConfirmOpen}
        preferredAction="cancel"
        title="部分内容循证不足"
        message="还有内容缺少充分循证。仍要继续生成演示文稿吗？"
        confirmLabel="继续生成"
        cancelLabel="返回检查"
        onConfirm={() => {
          setPptEvidenceConfirmOpen(false);
          skipPptEvidenceCheckRef.current = true;
          fillQuick(pendingPptGenerateCommandRef.current || '生成PPT');
        }}
        onCancel={() => {
          complianceNextPassRef.current = false;
          setPptEvidenceConfirmOpen(false);
        }}
      />
      <ConfirmModal
        open={complianceNextOpen}
        preferredAction="cancel"
        title="仍有合规问题"
        message="还有未处理的合规问题。可先返回修改，或继续下一步。"
        confirmLabel="继续下一步"
        cancelLabel="返回修改"
        onConfirm={() => {
          setComplianceNextOpen(false);
          const action = complianceNextActionRef.current;
          complianceNextActionRef.current = null;
          action?.();
        }}
        onCancel={locateFirstRisk}
        onDismiss={dismissRiskReview}
      />
      <ConfirmModal
        open={uncategorizedGenerateOpen}
        preferredAction="cancel"
        title="未分类文件不会被引用"
        message="左侧「未分类」里还有文件。生成故事线、页面脚本和演示文稿时不会解析或引用它们。可先调整分类，或继续生成。"
        confirmLabel="继续生成"
        cancelLabel="去调整分类"
        onConfirm={() => {
          const pending = pendingUncategorizedGenerateRef.current;
          pendingUncategorizedGenerateRef.current = null;
          setUncategorizedGenerateOpen(false);
          if (!pending) return;
          bypassUncategorizedGenerateRef.current = true;
          try {
            if (pending.via === 'quick') fillQuick(pending.text);
            else if (pending.via === 'storyline') openStoryline();
            else runWorkspaceMockCommand(pending.text);
          } finally {
            bypassUncategorizedGenerateRef.current = false;
          }
        }}
        onCancel={() => {
          pendingUncategorizedGenerateRef.current = null;
          complianceNextPassRef.current = false;
          setUncategorizedGenerateOpen(false);
          setContextPanelOpen(true);
        }}
      />

      <CreationMethodModal
        open={creationMethodOpen}
        onClose={() => setCreationMethodOpen(false)}
        onCreateNew={createNewContentFromHome}
        onOpenLocal={handleCreationFileSelected}
        onOpenCms={openCmsFileFromHome}
      />

      {pickerOpen && pickerMode === 'reference' && (
        pickerCat === '参考知识' ||
        pickerCat === '参考文献' ||
        pickerCat === '视觉参考' ||
        pickerCat === '目标解读材料' ||
        pickerCat === '其他参考知识'
      ) ? (
        <LiteraturePickerModal
          open
          knowledgeItems={library}
          addedLiteratureIds={addedLiteratureIds}
          uploadCat={pickerCat}
          productName={selectedProduct?.name ?? null}
          onClose={() => {
            homePromoAttachRef.current = false;
            setPickerOpen(false);
            setOpenPickedMaterialInPreview(false);
          }}
          onAddLiterature={addLiteratureToTask}
          onAddKnowledge={(item) => {
            handleMaterialPicked({
              existingId: item.id,
              title: item.title,
              meta: item.meta,
              cat: item.cat,
              cms: item.cms,
              fileName: item.fileName,
              contentType: item.contentType,
              contentText: item.contentText,
              contentUrl: item.contentUrl,
              mimeType: item.mimeType,
              validUntil: item.validUntil,
            }, { keepPickerOpen: true });
          }}
          onUpload={(item) => handleMaterialPicked(item, { keepPickerOpen: true })}
          onUploadMany={(items) => handleMaterialsPicked(items, { keepPickerOpen: true })}
        />
      ) : pickerOpen && (
        <Suspense fallback={<p className="small" role="status">正在加载素材选择器…</p>}>
        <MaterialPickerModal
          open={pickerOpen}
          defaultCat={pickerCat}
          initialTab={pickerTab}
          categories={cats}
          mode={pickerMode}
          knowledgeItems={library}
          onClose={() => {
            homePromoAttachRef.current = false;
            setPickerOpen(false);
            setOpenPickedMaterialInPreview(false);
          }}
          onConfirm={handleMaterialPicked}
          onConfirmMany={handleMaterialsPicked}
        />
        </Suspense>
      )}

      <MaterialDetailModal item={previewMaterial} onClose={() => setPreviewMaterial(null)} />

      {/* Modal */}
      <div className={`modal-bg ${showModal ? 'show' : ''}`} onClick={e => {
        if ((e.target as HTMLElement).className.includes('modal-bg')) {
          setShowModal(false);
        }
      }}>
        <div className="modal">
          <h3>{modalContent.title}</h3>
          <div className="small" style={{ fontSize: '13px', lineHeight: 1.8 }} dangerouslySetInnerHTML={{ __html: modalContent.body }} />
          <div className="quick-row">
            <button data-action="quiet" className="btn" onClick={() => setShowModal(false)}>关闭</button>
          </div>
        </div>
      </div>

      {/* Copy Edit Modal */}
      <div className={`modal-bg ${showCopyEditModal ? 'show' : ''}`} onClick={e => {
        if ((e.target as HTMLElement).className.includes('modal-bg')) {
          setShowCopyEditModal(false);
        }
      }}>
        <div className="modal">
          <h3>编辑文案</h3>
          <textarea
            className="inline-edit"
            value={editingCopy}
            onChange={e => setEditingCopy(e.target.value)}
            style={{ width: '100%', minHeight: '200px' }}
          />
          <div className="quick-row">
            <button data-action="quiet" className="btn" onClick={() => setShowCopyEditModal(false)}>取消</button>
            <button data-action="primary" className="btn primary" onClick={() => {
              const idx = selectedCopies.findIndex(Boolean);
              const i = idx >= 0 ? idx : 0;
              setCopies((prev) =>
                prev.map((c, j) => (j === i ? { ...c, body: editingCopy } : c))
              );
              toast('文案修改已保存');
              setShowCopyEditModal(false);
            }}>保存修改</button>
          </div>
        </div>
      </div>

      <ImageTemplatePickerModal
        open={Boolean(imageTemplateModal)}
        preferredTitle={imageTemplateModal?.templateHint}
        onClose={() => setImageTemplateModal(null)}
        onSkip={() => {
          if (!imageTemplateModal) return;
          executeVisualGeneration(
            imageTemplateModal.pendingNote,
            [],
            imageTemplateModal.imagesPerCopy
          );
        }}
        onConfirm={(templateIds) => {
          if (!imageTemplateModal) return;
          executeVisualGeneration(
            imageTemplateModal.pendingNote,
            templateIds,
            imageTemplateModal.imagesPerCopy
          );
        }}
      />

      {/* Team Modification Modal */}
      <WorkbenchDialog open={showTeamModal} className="modal-bg show" label="提交团队意见收集" onClose={() => {
          setShowTeamModal(false);
          setTeamReviewPosterPlanBRequestId(null);
          setTeamReviewPosterPlanCRequestId(null);
          setTeamAssigneeRoles([]);
      }}>
        <div className="modal team-invite-dialog">
          <h3>提交团队意见收集</h3>
          <div className="team-invite-fields">
            {teamReviewTarget && (
              <div className="team-invite-summary">
                <h4>本次提交内容</h4>
                <div className="small">
                  类型：<strong>{TEAM_CONTENT_LABELS[teamReviewTarget]}</strong>
                  {buildTeamPayload(teamReviewTarget)?.title
                    ? ` · ${buildTeamPayload(teamReviewTarget)?.title}`
                    : ''}
                  {teamReviewPosterPlanBRequestId
                    ? ` · ${
                        posterPlanB.requests.find(
                          (item) => item.id === teamReviewPosterPlanBRequestId
                        )?.title || '当前海报'
                      }`
                    : ''}
                  {teamReviewPosterPlanCRequestId
                    ? ` · ${
                        posterPlanC.requests.find(
                          (item) => item.id === teamReviewPosterPlanCRequestId
                        )?.title || '当前海报/图片'
                      }`
                    : ''}
                </div>
              </div>
            )}
            <fieldset className="team-invite-people">
              <legend>分配给（可多选）</legend>
              <div className="small">
                每位被选同事各收到一项任务。
              </div>
              <div className="team-invite-options">
                <label className="option team-assignee-option">
                  <input
                    type="checkbox"
                    checked={
                      teamAssigneeRoles.includes('medical') &&
                      teamAssigneeRoles.includes('marketing')
                    }
                    onChange={(e) => setAllTeamAssigneeRoles(e.target.checked)}
                  />
                  <div>
                    <strong>全选</strong>
                  </div>
                </label>
                {(['medical', 'marketing'] as const).map((role) => {
                  const profile = ROLE_PROFILES[role];
                  return (
                    <label key={role} className="option team-assignee-option">
                      <input
                        type="checkbox"
                        checked={teamAssigneeRoles.includes(role)}
                        onChange={() => toggleTeamAssigneeRole(role)}
                      />
                      <div>
                        <strong>
                          {profile.name}（{profile.dept}）
                        </strong>
                      </div>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <div className="team-invite-deadline">
              <label htmlFor="team-review-deadline">修改截止时间</label>
              <input
                id="team-review-deadline"
                type="datetime-local"
                className="input"
                value={deadline}
                onChange={e => setDeadline(e.target.value)}
              />
            </div>
          </div>
          <div className="quick-row team-invite-actions">
            <button
              data-action="quiet"
              className="btn"
              onClick={() => {
                setShowTeamModal(false);
                setTeamReviewPosterPlanBRequestId(null);
                setTeamReviewPosterPlanCRequestId(null);
                setTeamAssigneeRoles([]);
              }}
            >
              取消
            </button>
            <NextStepButton
              onClick={() => {
                if (teamAssigneeRoles.length === 0 || !deadline) {
                  toast('请至少选择一位同事并设置截止时间');
                  return;
                }
                if (!currentSessionId) {
                  toast('请先保存当前任务');
                  return;
                }
                persistCurrentSession();
                const target = teamReviewTarget || 'copy';
                const label = TEAM_CONTENT_LABELS[target];
                const baseCopy = target === 'copy' ? getActiveCopyBody() || '' : '';
                if (baseCopy) setCopyRevisionBase(baseCopy);
                if (target === 'visual' && generatedImages.length > 0) {
                  setImageReviewOrigins([...generatedImages]);
                  setImageReviewStatuses(generatedImages.map(() => null));
                }

                const assigneeLabels: string[] = [];
                const existingTasks = loadReviewTasks();
                teamAssigneeRoles.forEach((role, index) => {
                  const assignee = ROLE_PROFILES[role];
                  const reviewItemId =
                    teamReviewPosterPlanBRequestId ||
                    teamReviewPosterPlanCRequestId ||
                    '';
                  const existingTask = existingTasks.find(
                    (task) =>
                      task.sessionId === currentSessionId &&
                      task.contentType === target &&
                      task.assigneeRole === role &&
                      (task.contentItemId || '') === reviewItemId
                  );
                  const posterRequest = teamReviewPosterPlanBRequestId
                    ? posterPlanB.requests.find(
                        (item) => item.id === teamReviewPosterPlanBRequestId
                      )
                    : teamReviewPosterPlanCRequestId
                      ? posterPlanC.requests.find(
                          (item) => item.id === teamReviewPosterPlanCRequestId
                        )
                      : null;
                  const now = Date.now();
                  const task: ReviewTask = {
                    ...existingTask,
                    id:
                      existingTask?.id ||
                      `rt_${now}_${index}_${Math.random().toString(36).slice(2, 8)}`,
                    sessionId: currentSessionId,
                    title: posterRequest ? `${taskTitle} · ${posterRequest.title}` : taskTitle,
                    contentType: target,
                    contentItemId: reviewItemId || undefined,
                    assigneeRole: role,
                    assigneeName: assignee.name,
                    assignerName: ROLE_PROFILES.ops.name,
                    deadline,
                    status: 'pending',
                    createdAt: existingTask?.createdAt || now,
                    updatedAt: now,
                    baseCopyText: baseCopy || undefined,
                    copyRevisionBase: baseCopy || undefined,
                    reviewRound: (existingTask?.reviewRound || 0) + 1,
                    completedReviewCount:
                      existingTask?.completedReviewCount ||
                      (existingTask?.status === 'completed' ? 1 : 0),
                  };
                  upsertReviewTask(task);
                  assigneeLabels.push(`${assignee.name}（${assignee.dept}）`);
                });
                refreshReviewTasks();
                if (teamReviewPosterPlanBRequestId) {
                  setPosterPlanB((prev) => ({
                    ...prev,
                    requests: prev.requests.map((item) =>
                      item.id === teamReviewPosterPlanBRequestId
                        ? {
                            ...item,
                            teamReviewStatus: 'pending',
                            phase: item.phase === 'veeva' ? 'veeva' : 'team',
                          }
                        : item
                    ),
                  }));
                }
                if (teamReviewPosterPlanCRequestId) {
                  setPosterPlanC((prev) => ({
                    ...prev,
                    requests: prev.requests.map((item) =>
                      item.id === teamReviewPosterPlanCRequestId
                        ? { ...item, teamReviewStatus: 'pending' }
                        : item
                    ),
                  }));
                }
                const namesText = assigneeLabels.join('、');
                const pptInvitation = teamReviewTarget === 'ppt' && entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT';
                if (pptInvitation) addTab('team');
                setShowTeamModal(false);
                setTeamReviewPosterPlanBRequestId(null);
                setTeamReviewPosterPlanCRequestId(null);
                setTeamAssigneeRoles([]);
                toast(`已向 ${namesText} 分配${label}修改任务`);
                addMsg(
                  'user',
                  `邀请 ${namesText} 审阅${label}（截止 ${deadline.replace('T', ' ')}）`,
                  selectedModel
                );
                addMsg(
                  'ai',
                  pptInvitation
                    ? `已邀请 ${assigneeLabels.length} 位同事，可在「意见收集」查看进度。`
                    : `已为 ${assigneeLabels.length} 位同事创建意见收集任务，可在各自首页查看并反馈。`,
                  'DeepSeek-V3.1'
                );
              }}
            >
              发送邀请
            </NextStepButton>
          </div>
        </div>
      </WorkbenchDialog>

      <ConfirmModal
        open={posterUnsavedOpen}
        title="未完成的手动编辑"
        message="当前图片还有未完成的手动编辑。请先完成编辑，或放弃修改后再继续。"
        confirmLabel="放弃修改并继续"
        cancelLabel="继续编辑"
        danger
        onConfirm={() => {
          const action = posterUnsavedActionRef.current;
          posterUnsavedActionRef.current = null;
          setPosterUnsavedOpen(false);
          setDrawerOpen(false);
          setPosterEditorDirty(false);
          posterEditorDirtyRef.current = false;
          action?.();
        }}
        onCancel={() => {
          posterUnsavedActionRef.current = null;
          setPosterUnsavedOpen(false);
        }}
      />

      <ConfirmModal
        open={Boolean(deleteConfirm)}
        title="删除对话"
        message={
          deleteConfirm
            ? `删除「${deleteConfirm.title}」后无法恢复。`
            : ''
        }
        confirmLabel="删除对话"
        cancelLabel="保留对话"
        danger
        onConfirm={handleDeleteSession}
        onCancel={() => setDeleteConfirm(null)}
      />

      <ConfirmModal
        open={Boolean(rollbackConfirm)}
        title="回退到此版本"
        message={
          rollbackConfirm
            ? `回退到「${rollbackConfirm.targetLabel}」？当前预览会换成该版本的结果。`
            : ''
        }
        confirmLabel="回退到此版本"
        cancelLabel="保留当前版本"
        onConfirm={confirmRollbackModificationTask}
        onCancel={() => setRollbackConfirm(null)}
      />

      {showVideoScriptEditModal && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowVideoScriptEditModal(false);
          }}
        >
          <div className="modal video-script-edit-modal">
            <div className="modal-head">
              <h3>修改视频脚本</h3>
              <button data-action="quiet" data-icon-only className="icon-btn" aria-label="关闭" title="关闭" onClick={() => setShowVideoScriptEditModal(false)}>×</button>
            </div>
            <div className="small" style={{ marginBottom: 10 }}>
              修改标题、分镜、旁白或合规说明后，点保存会重新生成视频并覆盖当前结果。
            </div>
            <textarea
              className="input video-script-edit-textarea"
              value={videoScriptDraft}
              onChange={(e) => setVideoScriptDraft(e.target.value)}
            />
            <div className="quick-row" style={{ marginTop: 12 }}>
              <button type="button" data-action="quiet" className="btn" onClick={() => setShowVideoScriptEditModal(false)}>
                继续编辑
              </button>
              <button type="button" data-action="primary" className="btn primary" onClick={saveVideoScriptAndRegenerate}>
                保存并重新生成视频
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      <div className={`toast ${showToast ? 'show' : ''}`}>{toastText}</div>
    </div>
  );
}

function VideoPreviewPlayer({ version }: { version: VideoRenderVersion }) {
  const [videoFailed, setVideoFailed] = useState(false);
  const usePoster =
    videoFailed || !version.videoUrl?.trim();
  if (usePoster && version.posterDataUrl) {
    return (
      <div className="video-preview-wrap video-preview-poster-only">
        <img
          className="video-preview-player"
          src={version.posterDataUrl}
          alt={version.name}
        />
        <div className="small video-preview-demo-hint">演示占位成片（预览图）</div>
      </div>
    );
  }
  return (
    <div className="video-preview-wrap">
      <video
        className="video-preview-player"
        src={version.videoUrl}
        poster={version.posterDataUrl}
        controls
        preload="metadata"
        onError={() => setVideoFailed(true)}
      />
    </div>
  );
}

function DrawableImagePreview({ item }: { item: LibraryItem }) {
  const [brushActive, setBrushActive] = useState(false);
  const [strokes, setStrokes] = useState<string[]>([]);
  const [activeStroke, setActiveStroke] = useState<string>('');
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef('');

  const pointFromEvent = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1000;
    const y = ((event.clientY - rect.top) / rect.height) * 1000;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const finishStroke = () => {
    const completedStroke = activeStrokeRef.current;
    if (completedStroke) setStrokes((prev) => [...prev, completedStroke]);
    activeStrokeRef.current = '';
    setActiveStroke('');
    drawingRef.current = false;
  };

  return (
    <div className="image-draw-editor">
      <div className="image-draw-toolbar">
        <button
          type="button"
          className={`btn image-draw-tool ${brushActive ? 'primary active' : 'soft'}`}
          onClick={() => setBrushActive((active) => !active)}
        >
          <Paintbrush className="h-3.5 w-3.5" />
          画笔
        </button>
        <button
          type="button"
          className="btn soft image-draw-tool"
          disabled={strokes.length === 0 && !activeStroke}
          onClick={() => {
            setStrokes([]);
            activeStrokeRef.current = '';
            setActiveStroke('');
            drawingRef.current = false;
          }}
        >
          <Eraser className="h-3.5 w-3.5" />
          清除
        </button>
      </div>
      <div className="image-draw-canvas">
        <img src={item.contentUrl} alt={item.title} draggable={false} />
        <svg
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          className={`image-draw-layer ${brushActive ? 'active' : ''}`}
          onPointerDown={(event) => {
            if (!brushActive) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drawingRef.current = true;
            const point = pointFromEvent(event);
            activeStrokeRef.current = point;
            setActiveStroke(point);
          }}
          onPointerMove={(event) => {
            if (!brushActive || !drawingRef.current) return;
            activeStrokeRef.current = `${activeStrokeRef.current} ${pointFromEvent(event)}`;
            setActiveStroke(activeStrokeRef.current);
          }}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
        >
          {strokes.map((points, index) => (
            <polyline key={index} points={points} className="image-draw-stroke" />
          ))}
          {activeStroke && <polyline points={activeStroke} className="image-draw-stroke" />}
        </svg>
      </div>
    </div>
  );
}

const PPT_MAJOR_VERSION_SEED = [
  { id: 'major-v1', label: 'V1', time: '今天 10:08', depth: 2 },
  { id: 'major-v2', label: 'V2', time: '今天 15:24', depth: 1 },
  { id: 'major-latest', label: '当前', time: '刚刚', depth: 0 },
];

function WorkspaceRightPanel({
  state,
  setState,
  openDetail,
  fillQuick,
  toast,
  setDrawerOpen,
  openedFile,
  onCloseOpenedFile,
  onOpenLocalFile,
  generatedImages,
  generatedImageMeta,
  imageReviewOrigins,
  imageReviewStatuses,
  onAcceptImageReview,
  onRejectImageReview,
  onAcceptAllImageReviews,
  onRejectAllImageReviews,
  topics,
  copies,
  scriptContent = '',
  onScriptContentChange,
  teamResult,
  videoResult,
  pptResult,
  pptOutline,
  pptOutlineChangeSummary,
  articleOutline,
  onArticleOutlineChange,
  onRegenerateArticleOutline,
  onGenerateArticle,
  longImageOutline,
  onLongImageOutlineChange,
  onRegenerateLongImageOutline,
  onGenerateLongImage,
  selectedLongImageTemplateId,
  onSelectLongImageTemplate,
  onSwitchLongImageTemplate,
  longImageTemplateOptions,
  moreImageTemplates,
  pptVersions,
  selectedPptVersionId,
  selectedPptTemplateId,
  pptTemplateOptions,
  morePptTemplates,
  richTextContent,
  onRichTextChange,
  creatorPptPageIndex,
  pptPageVersionEpoch,
  onCreatorPptPageChange,
  onReorderCreatorPptSlides,
  onAddCreatorPptSlide,
  onDeleteCreatorPptSlide,
  pageModificationTasks,
  imageModificationTasks,
  imagePageVersionEpoch,
  onSpeakerNotesChange,
  onRestorePageVersion,
  onRestoreImageVersion,
  creatorPptComments,
  workspaceElementId,
  onWorkspaceElementSelect,
  onSelectPptTemplate,
  onPptOutlineChange,
  onRollbackPptSlides,
  onDiscardPptPageVersions,
  onConfirmPptDesigns,
  onRegeneratePptOutline,
  isGenerating,
  onSelectPptVersion,
  onStartPptFlow,
  insightSummary,
  topicInsightReportText,
  selectedTopics,
  setSelectedTopics,
  copyCountPerTopic,
  setCopyCountPerTopic,
  selectedCopies,
  setSelectedCopies,
  selectedImages,
  setSelectedImages,
  setEditingCopy,
  setShowCopyEditModal,
  teamModificationInProgress,
  onOpenTeamReview,
  videoVersions,
  selectedVideoVersionId,
  selectedVideoIds,
  draggingVideoId,
  onSelectVideoVersion,
  onOpenVideoScriptEditor,
  onRegenerateVideoVersion,
  onToggleVideoSelection,
  onVideoDragStart,
  onVideoDrop,
  onExportMergedVideos,
  runCopy,
  runInsight,
  runTopicInsightAgent,
  expandTopics,
  hotInsightReport,
  recommendedTopics,
  literatureResults,
  addedLiteratureIds,
  onAddLiteratureToTask,
  taskTitle,
  onDownloadInsightReport,
  onStartVisualFlow,
  onOpenImageEditor,
  onOpenMeetingCanvasEditor,
  userRole,
  reviewerMode,
  reviewContentType,
  reviewerPptPageIndex,
  onCompletePptReview,
  reviewerAllowedTabs,
  posterPlaceholder,
  onSavePptOutlineReview,
  copyRevisions,
  copyRevisionBase,
  onSaveCopyReview,
  onOpenPptSlideEditor,
  literatureSearching,
  onResearchLiterature,
  literatureRecommendOpen,
  onCloseLiteratureRecommend,
  contentBrief,
  onContentBriefChange,
  storylineContent,
  onStorylineChange,
  brand,
  meetingMaterials,
  onGenerateMeetingKv,
  onUseUploadedMeetingKv,
  onActivateMeetingKv,
  onConfirmMeetingKv,
  onConfirmMeetingKvAndOpenTemplateBrief,
  onOpenMeetingTemplateBrief,
  posterPlanB,
  onPosterPlanBChange,
  onGeneratePosterPlanBKv,
  onUseUploadedPosterPlanBKv,
  onActivatePosterPlanBKv,
  onConfirmPosterPlanBKv,
  onConfirmPosterPlanBKvAndOpenList,
  onGeneratePosterPlanB,
  onOpenPosterPlanBResult,
  onOpenPosterPlanBMainKv,
  onOpenPosterPlanBList,
  onStartNewPosterPlanB,
  onOpenPosterPlanBTeamReview,
  onSubmitPosterPlanBVeeva,
  onConfirmPosterPlanBVeeva,
  posterPlanC,
  onPosterPlanCChange,
  onStartPosterPlanCKvRoute,
  onStartPosterPlanCDirectRoute,
  onGeneratePosterPlanC,
  onOpenPosterPlanCResult,
  onOpenPosterPlanCMainKv,
  onOpenPosterPlanCList,
  onStartNewPosterPlanC,
  onOpenPosterPlanCTeamReview,
  onSubmitPosterPlanCVeeva,
  onConfirmPosterPlanCVeeva,
  imageStudio,
  onSelectImageStudioProduct,
  onCloseImageStudioProduct,
  onImageStudioChange,
  posterWorkspaceActions,
  onPosterStudioRegenerate,
  onPosterStudioResize,
  onPosterStudioExpand,
  onPosterStudioRetry,
  onPosterStudioDrop,
  onPosterStudioManualEdit,
  onPosterStudioRename,
  onPosterStudioBrushChange,
  posterBrushClearToken,
  onPosterStudioSyncCanva,
  onPosterStudioBeforeRemove,
  videoStudio,
  onVideoStudioAction,
  aiVideoFocus,
  onAiVideoFocus,
  onExitVideoStudio,
  onExportVideoStudio,
  onAiVideoClipsChange,
  onBindAiVideoStudio,
  meetingInfoDraft,
  onMeetingMaterialsChange,
  onMeetingInfoDraftChange,
  onAddMeetingSession,
  onApplyMeetingInfo,
  onOpenMeetingTemplates,
  onOpenMeetingSessions,
  onRefreshMeetingMaterials,
  onRegenerateCurrentMeetingArtifact,
  onImportLocalPpt,
  selectedProduct,
  entryContext,
  flowEntry,
  previewedImageAssetKey,
  hasConferenceKv,
  hasConferencePoster,
  hasConferenceMobile,
  onImportLocalPoster,
  onSelectFlowStep,
  onUploadBrief,
  targetMaterials = [],
  onUploadTargetMaterials,
  onRemoveTargetMaterial,
  onFillTaskProposal,
  onApplyPromoScenario,
  onOpenAddEvidenceMaterial,
  onGenerateEvidenceOutline,
  onOpenInsightStep,
  onOpenReferenceMaterials,
  onGenerateInsightReport,
  onRecommendLiterature,
  onRecommendPageLiterature,
  onOpenStoryline,
  generationLangs,
  onGenerationLangChange,
  onOpenVisualReference,
  sessionReviewTasks,
  referenceMaterials,
  previewOpen,
  onTogglePreview,
  intakePreview = false,
  flowSteps = null,
  preferContentBrief = false,
  deckCreateMode = 'new',
  onDeckCreateModeChange,
  onOpenExistingPpt,
}: {
  state: AppState;
  sessionReviewTasks: ReviewTask[];
  referenceMaterials: LibraryItem[];
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  openDetail: (title: string, body: string) => void;
  fillQuick: (text: string) => void;
  toast: (text: string) => void;
  setDrawerOpen: (open: boolean) => void;
  openedFile: LibraryItem | null;
  onCloseOpenedFile: () => void;
  onOpenLocalFile: () => void;
  generatedImages: string[];
  generatedImageMeta: GeneratedImageMeta[];
  imageReviewOrigins: string[];
  imageReviewStatuses: ImageReviewStatus[];
  onAcceptImageReview: (index: number) => void;
  onRejectImageReview: (index: number) => void;
  onAcceptAllImageReviews: () => void;
  onRejectAllImageReviews: () => void;
  topics: TopicItem[];
  copies: CopyItem[];
  scriptContent?: string;
  onScriptContentChange?: (text: string) => void;
  teamResult: TeamResult | null;
  videoResult: VideoResult | null;
  pptResult: PptResult | null;
  pptOutline: PptOutline | null;
  pptOutlineChangeSummary?: {
    hasExistingPpt: boolean;
    hasChanges: boolean;
    changedCount: number;
    templateChanged: boolean;
  };
  articleOutline: ArticleOutline | null;
  onArticleOutlineChange: (outline: ArticleOutline) => void;
  onRegenerateArticleOutline: () => void;
  onGenerateArticle: () => void;
  longImageOutline: PptOutline | null;
  onLongImageOutlineChange: (outline: PptOutline) => void;
  onRegenerateLongImageOutline: () => void;
  onGenerateLongImage: () => void;
  selectedLongImageTemplateId: string | null;
  onSelectLongImageTemplate: (id: string | null) => void;
  onSwitchLongImageTemplate: (templateId: string) => void;
  longImageTemplateOptions: ImageBuiltinTemplate[];
  moreImageTemplates: ImageBuiltinTemplate[];
  pptVersions: PptDesignVersion[];
  selectedPptVersionId: string | null;
  selectedPptTemplateId: string | null;
  pptTemplateOptions: PptBuiltinTemplate[];
  morePptTemplates: PptBuiltinTemplate[];
  richTextContent: string;
  onRichTextChange: (html: string) => void;
  creatorPptPageIndex: number;
  pptPageVersionEpoch: number;
  onCreatorPptPageChange: (index: number) => void;
  onReorderCreatorPptSlides: (fromIndex: number, toIndex: number) => void;
  onAddCreatorPptSlide: (afterIndex: number, slides?: PptSlide[]) => void;
  onDeleteCreatorPptSlide: (index: number) => void;
  pageModificationTasks: ModificationTask[];
  imageModificationTasks: ModificationTask[];
  imagePageVersionEpoch: number;
  onSpeakerNotesChange: (pageIndex: number, notes: string) => void;
  onRestorePageVersion: (task: ModificationTask) => void;
  onRestoreImageVersion: (task: ModificationTask) => void;
  creatorPptComments: PptReviewComment[];
  workspaceElementId: string | null;
  onWorkspaceElementSelect: (selection: SelectableSvgSelection | null, slideIndex: number) => void;
  onSelectPptTemplate: (id: string | null) => void;
  onPptOutlineChange: (outline: PptOutline) => void;
  onRollbackPptSlides: (slides: PptSlide[]) => void;
  onDiscardPptPageVersions: () => void;
  onConfirmPptDesigns: (mode?: 'template' | 'no-template', templateId?: string) => void;
  onRegeneratePptOutline: () => void;
  isGenerating: boolean;
  onSelectPptVersion: (v: PptDesignVersion) => void;
  onStartPptFlow: () => void;
  insightSummary: string;
  topicInsightReportText: string;
  selectedTopics: boolean[];
  setSelectedTopics: React.Dispatch<React.SetStateAction<boolean[]>>;
  copyCountPerTopic: number;
  setCopyCountPerTopic: React.Dispatch<React.SetStateAction<number>>;
  selectedCopies: boolean[];
  setSelectedCopies: React.Dispatch<React.SetStateAction<boolean[]>>;
  selectedImages: boolean[];
  setSelectedImages: React.Dispatch<React.SetStateAction<boolean[]>>;
  setEditingCopy: React.Dispatch<React.SetStateAction<string>>;
  setShowCopyEditModal: React.Dispatch<React.SetStateAction<boolean>>;
  teamModificationInProgress: boolean;
  onOpenTeamReview: (type: TeamContentType) => void;
  videoVersions: VideoRenderVersion[];
  selectedVideoVersionId: string | null;
  selectedVideoIds: string[];
  draggingVideoId: string | null;
  onSelectVideoVersion: (v: VideoRenderVersion) => void;
  onOpenVideoScriptEditor: (videoId?: string) => void;
  onRegenerateVideoVersion: (videoId: string) => void;
  onToggleVideoSelection: (id: string, checked: boolean) => void;
  onVideoDragStart: (id: string | null) => void;
  onVideoDrop: (dragId: string, targetId: string) => void;
  onExportMergedVideos: () => void;
  runCopy: (note?: string, opts?: { copiesPerTopic?: number }) => void;
  runInsight: (note?: string) => void;
  runTopicInsightAgent: (note?: string) => void;
  expandTopics: () => void;
  hotInsightReport: HotInsightReport | null;
  recommendedTopics: TopicRecommendationItem[];
  literatureResults: LiteratureArticle[];
  literatureSearching?: boolean;
  addedLiteratureIds: string[];
  onAddLiteratureToTask: (article: LiteratureArticle) => void;
  onResearchLiterature?: () => void;
  literatureRecommendOpen?: boolean;
  onCloseLiteratureRecommend?: () => void;
  contentBrief?: ContentBrief | null;
  onContentBriefChange?: (brief: ContentBrief) => void;
  storylineContent?: string;
  onStorylineChange?: (text: string) => void;
  brand?: ContentBrand;
  meetingMaterials?: MeetingMaterialsState;
  onGenerateMeetingKv?: () => void;
  onUseUploadedMeetingKv?: (fileName: string, dataUrl: string) => void;
  onActivateMeetingKv?: (candidateId: string) => void;
  onConfirmMeetingKv?: (candidateId: string) => void;
  onConfirmMeetingKvAndOpenTemplateBrief?: (candidateId: string) => void;
  onOpenMeetingTemplateBrief?: () => void;
  posterPlanB?: PosterPlanBState;
  onPosterPlanBChange?: (next: PosterPlanBState) => void;
  onGeneratePosterPlanBKv?: () => void;
  onUseUploadedPosterPlanBKv?: (fileName: string, dataUrl: string) => void;
  onActivatePosterPlanBKv?: (candidateId: string) => void;
  onConfirmPosterPlanBKv?: (candidateId: string) => void;
  onConfirmPosterPlanBKvAndOpenList?: (candidateId: string) => void;
  onGeneratePosterPlanB?: () => void;
  onOpenPosterPlanBResult?: (requestId: string) => void;
  onOpenPosterPlanBMainKv?: () => void;
  onOpenPosterPlanBList?: () => void;
  onStartNewPosterPlanB?: () => void;
  onOpenPosterPlanBTeamReview?: (requestId: string) => void;
  onSubmitPosterPlanBVeeva?: (requestId: string) => void;
  onConfirmPosterPlanBVeeva?: () => void;
  posterPlanC?: PosterPlanCState;
  onPosterPlanCChange?: (next: PosterPlanCState) => void;
  onStartPosterPlanCKvRoute?: () => void;
  onStartPosterPlanCDirectRoute?: () => void;
  onGeneratePosterPlanC?: () => void;
  onOpenPosterPlanCResult?: (requestId: string) => void;
  onOpenPosterPlanCMainKv?: () => void;
  onOpenPosterPlanCList?: () => void;
  onStartNewPosterPlanC?: () => void;
  onOpenPosterPlanCTeamReview?: (requestId: string) => void;
  onSubmitPosterPlanCVeeva?: (requestId: string) => void;
  onConfirmPosterPlanCVeeva?: () => void;
  imageStudio?: ImageStudioState;
  onSelectImageStudioProduct?: (productId: string) => void;
  onCloseImageStudioProduct?: (productId: string) => void;
  onImageStudioChange?: (updater: (prev: ImageStudioState) => ImageStudioState) => void;
  posterWorkspaceActions: PosterWorkspaceActions;
  onPosterStudioRegenerate?: (productId: string) => void;
  onPosterStudioResize?: (productId: string, target: PosterResizeTarget) => void;
  onPosterStudioExpand?: (productId: string, expansion: PosterExpansion) => void;
  onPosterStudioRetry?: (productId: string) => void;
  onPosterStudioDrop?: (productId: string, world?: { x: number; y: number }) => void;
  onPosterStudioManualEdit?: (productId: string) => void;
  onPosterStudioRename?: (productId: string, title: string) => void;
  onPosterStudioBrushChange?: (productId: string, active: boolean, bounds?: PosterPlacementBounds) => void;
  posterBrushClearToken?: number;
  onPosterStudioSyncCanva?: (productId: string) => void;
  onPosterStudioBeforeRemove?: (productIds: string[]) => boolean;
  videoStudio?: VideoStudioState;
  onVideoStudioAction?: (action: VideoStudioAction) => void;
  aiVideoFocus?: AiVideoFocus | null;
  onAiVideoFocus?: (focus: AiVideoFocus | null) => void;
  onExitVideoStudio?: () => void;
  onExportVideoStudio?: () => void;
  onAiVideoClipsChange?: (clips: AiVideoClip[]) => void;
  onBindAiVideoStudio?: (api: AiVideoStudioApi | null) => void;
  meetingInfoDraft?: MeetingSessionInfo | null;
  onMeetingMaterialsChange?: React.Dispatch<React.SetStateAction<MeetingMaterialsState>>;
  onMeetingInfoDraftChange?: (draft: MeetingSessionInfo | null) => void;
  onAddMeetingSession?: () => void;
  onCreateMeetingSession?: (name: string) => void;
  onApplyMeetingInfo?: (info: MeetingSessionInfo, source: 'upload' | 'fill') => void;
  onOpenMeetingTemplates?: (tab?: 'poster' | 'ppt') => void;
  onOpenMeetingSessions?: (opts?: { showAll?: boolean; tab?: 'info' | 'poster' | 'ppt' }) => void;
  onRefreshMeetingMaterials?: () => void;
  onRegenerateCurrentMeetingArtifact?: (kind: 'poster' | 'ppt') => void;
  onImportLocalPpt?: () => void;
  selectedProduct?: TaskProduct | null;
  entryContext?: HomeEntryContext | null;
  flowEntry?: ContentFlowEntry | null;
  previewedImageAssetKey?: VisualAssetKey | null;
  hasConferenceKv?: boolean;
  hasConferencePoster?: boolean;
  hasConferenceMobile?: boolean;
  onImportLocalPoster?: () => void;
  onSelectFlowStep: (step: ContentFlowStep) => void;
  onUploadBrief?: (files: File[]) => void;
  targetMaterials?: { id: number; name: string; pending: boolean }[];
  onUploadTargetMaterials?: (files: File[]) => void;
  onRemoveTargetMaterial?: (id: number) => void;
  onFillTaskProposal?: () => void;
  onApplyPromoScenario?: (scenarioId: string) => void;
  onOpenAddEvidenceMaterial?: () => void;
  onGenerateEvidenceOutline?: () => void;
  onOpenInsightStep?: () => void;
  onOpenReferenceMaterials?: () => void;
  onGenerateInsightReport?: () => void;
  onRecommendLiterature?: () => void;
  onRecommendPageLiterature?: (query: string) => void;
  onOpenStoryline?: () => void;
  generationLangs?: { storyline: Lang; outline: Lang; ppt: Lang };
  onGenerationLangChange?: (stage: 'storyline' | 'outline' | 'ppt', lang: Lang) => void;
  onOpenVisualReference?: () => void;
  taskTitle: string;
  onDownloadInsightReport: () => void;
  onStartVisualFlow: () => void;
  onOpenImageEditor: (src: string, index: number) => void;
  onOpenMeetingCanvasEditor?: (
    src: string,
    target: Extract<EditorTarget, { kind: 'meeting-poster' | 'meeting-ppt' }>,
    svg?: string
  ) => void;
  userRole: UserRole;
  reviewerMode: boolean;
  reviewContentType?: TeamContentType;
  reviewerPptPageIndex: number;
  onCompletePptReview?: () => void;
  reviewerAllowedTabs: TabKey[] | null;
  posterPlaceholder: string;
  onSavePptOutlineReview: () => void;
  copyRevisions: CopyRevision[];
  copyRevisionBase: string;
  onSaveCopyReview: (text: string) => void;
  onOpenPptSlideEditor: (index: number) => void;
  previewOpen: boolean;
  onTogglePreview: () => void;
  intakePreview?: boolean;
  flowSteps?: ContentFlowStep[] | null;
  preferContentBrief?: boolean;
  deckCreateMode?: DeckCreateMode;
  onDeckCreateModeChange?: (mode: DeckCreateMode) => void;
  onOpenExistingPpt?: (file: File) => void;
}) {
  const previewToggleRef = useRef<HTMLButtonElement>(null);
  const returnFocusToToggle = useRef(false);
  const toggleFromPreview = () => {
    returnFocusToToggle.current = true;
    onTogglePreview();
  };
  useEffect(() => {
    if (returnFocusToToggle.current) {
      previewToggleRef.current?.focus({ preventScroll: true });
      returnFocusToToggle.current = false;
    }
  }, [previewOpen]);
  const visibleTabs =
    reviewerMode && reviewerAllowedTabs?.length
      ? state.tabs.filter((t) => reviewerAllowedTabs.includes(t))
      : state.tabs;
  const hasPersistedPlanC =
    Boolean(posterPlanC && posterPlanC.route !== 'pending');
  const promoPptTask = entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT';
  const matchingReviews = promoPptTask ? sessionReviewTasks.filter((task) => task.contentType === 'ppt') : sessionReviewTasks;
  const reviewProgress = { invited: matchingReviews.length, completed: matchingReviews.filter((task) => task.status === 'completed').length };
  const seriesPosterFlow =
    flowEntry === 'posterPlanB' || entryContext?.source === 'poster-plan-b';
  const selectedSeriesPoster = seriesPosterFlow
    ? posterPlanB?.requests.find((item) => item.id === posterPlanB.currentRequestId) || null
    : null;
  const selectedSeriesPhase = selectedSeriesPoster ? posterPlanBPhase(selectedSeriesPoster) : null;
  const resolvedFlowEntry =
    entryContext?.source === 'poster-plan-c' || hasPersistedPlanC
      ? posterPlanC?.route === 'kv'
        ? 'posterPlanCKv'
        : posterPlanC?.route === 'direct'
          ? 'posterPlanCDirect'
          : null
      : flowEntry;
  const flowProgress: ContentFlowProgress = {
    create: true,
    insight: Boolean(topicInsightReportText.trim() || insightSummary.trim() || hotInsightReport),
    brief:
      seriesPosterFlow
        ? Boolean(
            posterPlanB?.kvBrief.requirement.trim() ||
              posterPlanB?.kvCandidates.length ||
              posterPlanB?.mainKvUrl
          )
        : flowEntry === 'conferencePoster' || entryContext?.source === 'poster'
          ? Boolean(
              meetingMaterials?.kvBrief.requirement.trim() ||
                meetingMaterials?.kvCandidates.length ||
                meetingMaterials?.mainKvUrl
            )
          : flowEntry === 'posterPlanCKv' ||
              flowEntry === 'posterPlanCDirect' ||
              entryContext?.source === 'poster-plan-c'
            ? Boolean(meetingMaterials?.taskProposal)
            : Boolean(contentBrief && !missingRequiredBriefLabels(contentBrief,
                entryContext?.source === 'evidence' || entryContext?.source === 'case' ? 'evidence' : 'default',
                hiddenEvidenceBriefFields(entryContext?.source)).length),
    literature: literatureResults.length > 0 || addedLiteratureIds.length > 0,
    storyline: Boolean(storylineContent?.trim()),
    outline: Boolean(pptOutline),
    articleOutline: Boolean(articleOutline),
    longImageOutline: Boolean(longImageOutline),
    ppt: Boolean(pptResult),
    copy: copies.length > 0 || Boolean(richTextContent.trim()) || Boolean(scriptContent.trim()),
    visual: generatedImages.length > 0,
    kv:
      flowEntry === 'posterPlanB' || entryContext?.source === 'poster-plan-b'
        ? Boolean(posterPlanB?.mainKvUrl)
        : flowEntry === 'conferencePoster' || entryContext?.source === 'poster'
          ? Boolean(meetingMaterials?.mainKvUrl)
          : Boolean(hasConferenceKv || posterPlanC?.mainKvUrl),
    poster: seriesPosterFlow
      ? selectedSeriesPhase === 'team' || selectedSeriesPhase === 'veeva'
      : Boolean(hasConferencePoster),
    mobile: Boolean(hasConferenceMobile),
    meetingTemplateBrief: Boolean(meetingMaterials?.templatesReady),
    meetingTemplates: Boolean(meetingMaterials?.templatesReady),
    meetingInfo: Boolean(
      (
        meetingMaterials?.sessions.find((item) => item.id === meetingMaterials.currentSessionId) ||
        meetingMaterials?.sessions.at(-1)
      )?.infoParsed
    ),
    sessionMaterials:
      flowEntry === 'conferencePoster' || entryContext?.source === 'poster'
        ? (() => {
            const session =
              meetingMaterials?.sessions.find((item) => item.id === meetingMaterials.currentSessionId) ||
              meetingMaterials?.sessions.at(-1);
            if (!session) return false;
            if (meetingMaterials?.outputKind === 'poster') return Boolean(session.posterReady);
            if (meetingMaterials?.outputKind === 'ppt') return Boolean(session.pptReady);
            return Boolean(session.posterReady || session.pptReady);
          })()
        : Boolean(meetingMaterials?.sessions.length),
    posterBrief: seriesPosterFlow
      ? Boolean(selectedSeriesPoster && selectedSeriesPhase !== 'brief')
      : Boolean(
          posterPlanB?.posterTitle.trim() ||
            posterPlanB?.posterCoreContent.trim() ||
            (posterPlanC && posterPlanC.route !== 'pending')
        ),
    videoBrief: Boolean(videoStudio?.briefConfirmed),
    videoHero: Boolean(videoStudio?.heroReady),
    videoStoryboard: Boolean(videoStudio?.storyboardReady),
    videoFrames: Boolean(videoStudio?.framesReady),
    video: Boolean(
      videoStudio?.clipsReady || videoStudio?.finalReady || videoResult || videoVersions.length
    ),
    team: seriesPosterFlow
      ? selectedSeriesPhase === 'veeva'
      : Boolean(teamResult || videoStudio?.teamReady || (promoPptTask && reviewProgress.invited)),
    submit: seriesPosterFlow
      ? selectedSeriesPoster?.veevaStatus === 'submitted'
      : state.submit,
  };
  const entryLabel =
    entryContext?.intent === 'insight'
      ? '话题洞察'
      : entryContext?.intent === 'ppt' || entryContext?.intent === 'ppt-template'
        ? 'PPT 内容'
        : entryContext?.intent === 'copy'
          ? '文案'
          : entryContext?.intent === 'visual' || entryContext?.intent === 'visual-template'
            ? '视觉'
            : entryContext?.intent === 'video'
              ? '视频'
              : '通用任务';
  const previewFile: LibraryItem | null =
    openedFile ||
    (generatedImages[0]
      ? {
          id: -1,
          cat: '生成图片',
          title: generatedImageMeta[0]?.copyTitle || (longImageOutline ? '生成长图' : '生成图片'),
          meta: longImageOutline ? 'AI 生成长图' : 'AI 生成图片',
          cms: false,
          def: false,
          addedAt: Date.now(),
          fileName: longImageOutline ? '生成长图.svg' : '生成图片.svg',
          contentType: 'image',
          contentUrl: generatedImages[0],
          mimeType: 'image/svg+xml',
        }
      : null);
  const isGeneratedImagePreview = previewFile?.cat === '生成图片' && previewFile.contentType === 'image';
  const isLongImageProduct = Boolean(longImageOutline) && isGeneratedImagePreview;
  const isPosterCanvas =
    (previewedImageAssetKey === 'poster' || previewedImageAssetKey === 'mobile') && isGeneratedImagePreview;
  const isKvCanvas = previewedImageAssetKey === 'kv' && isGeneratedImagePreview;
  const isSelectableImageProduct = isLongImageProduct || isPosterCanvas;
  const imageStudioMode = entryContext?.source === 'insight';
  const conferenceMeetingMode =
    flowEntry === 'conferencePoster' || entryContext?.source === 'poster';
  const posterPlanBMode =
    flowEntry === 'posterPlanB' || entryContext?.source === 'poster-plan-b';
  const currentPosterPlanBRequest =
    posterPlanB?.requests.find((item) => item.id === posterPlanB.currentRequestId) || null;
  const posterPlanCMode =
    flowEntry === 'posterPlanCKv' ||
    flowEntry === 'posterPlanCDirect' ||
    entryContext?.source === 'poster-plan-c' ||
    hasPersistedPlanC;
  const currentPosterPlanCRequest =
    posterPlanC?.requests.find((item) => item.id === posterPlanC.currentRequestId) || null;
  const visualReviewInvited = sessionReviewTasks.some((task) => task.contentType === 'visual');
  const previewPoster = posterPlanBMode ? currentPosterPlanBRequest : posterPlanCMode ? currentPosterPlanCRequest : null;
  const previewReviewInvited = previewPoster
    ? previewPoster.teamReviewStatus === 'pending' || previewPoster.teamReviewStatus === 'completed'
    : visualReviewInvited;
  const conferenceFlowCurrentId =
    flowEntry === 'conferencePoster'
      ? !state.active
        ? 'create'
        : state.active === 'brief'
          ? 'brief'
          : state.active === 'meeting-template-brief'
            ? 'meetingTemplateBrief'
            : state.active === 'meeting-sessions'
              ? meetingMaterials?.sessionTab === 'poster' || meetingMaterials?.sessionTab === 'ppt'
                ? 'sessionMaterials'
                : 'meetingInfo'
              : state.active === 'meeting-templates'
                ? 'meetingTemplates'
                : previewedImageAssetKey === 'kv' || state.active === 'visual'
                  ? 'kv'
                  : 'create'
      : flowEntry === 'posterPlanB'
        ? !state.active
          ? 'create'
          : state.active === 'brief'
            ? 'brief'
            : state.active === 'poster-plan-b'
              ? 'posterBrief'
              : state.active === 'team'
                ? 'team'
                : state.active === 'submit'
                  ? 'submit'
                  : state.active === 'visual' && previewedImageAssetKey === 'poster'
                    ? 'poster'
                    : previewedImageAssetKey === 'kv' || state.active === 'visual'
                      ? 'kv'
                      : 'create'
      : entryContext?.source === 'poster-plan-c' && !resolvedFlowEntry
        ? 'brief'
      : resolvedFlowEntry === 'posterPlanCKv' || resolvedFlowEntry === 'posterPlanCDirect'
        ? !state.active
          ? 'create'
          : state.active === 'brief'
            ? 'brief'
            : state.active === 'poster-plan-c'
              ? 'posterBrief'
              : state.active === 'visual' && previewedImageAssetKey === 'poster'
                ? 'poster'
                : previewedImageAssetKey === 'kv' || state.active === 'visual'
                  ? 'kv'
                  : 'posterBrief'
      : flowEntry === 'video' && entryContext?.source === 'more'
        ? !state.active
          ? 'create'
          : state.active === 'video-brief'
            ? 'videoBrief'
            : state.active === 'video-hero'
              ? 'videoHero'
              : state.active === 'video-storyboard'
                ? 'videoStoryboard'
                : state.active === 'video-frames'
                  ? 'videoFrames'
                  : state.active === 'video-render'
                    ? 'video'
                    : state.active === 'team'
                      ? 'team'
                      : state.active === 'submit'
                        ? 'submit'
                        : 'videoBrief'
      : flowEntry === 'script' && (scriptContent.trim() || state.active === 'copy')
        ? 'copy'
        : undefined;
  const meetingOutputKind =
    meetingMaterials?.outputKind === 'poster' || meetingMaterials?.outputKind === 'ppt'
      ? meetingMaterials.outputKind
      : null;
  const meetingFlowSteps =
    flowEntry === 'conferencePoster'
      ? buildContentFlowSteps('conferencePoster', {}, 'poster').map((step) => {
          if (step.id !== 'sessionMaterials') return step;
          if (meetingOutputKind === 'poster') return { ...step, label: '生成会议海报' };
          if (meetingOutputKind === 'ppt') return { ...step, label: '生成串场幻灯' };
          return step;
        })
      : null;
  const deckCreateTaskEnabled =
    (entryContext?.productFormat || 'PPT') === 'PPT' &&
    entryContext?.source !== 'evidence' &&
    entryContext?.source !== 'case' &&
    entryContext?.source !== 'poster' &&
    entryContext?.source !== 'poster-plan-b' &&
    entryContext?.source !== 'poster-plan-c' &&
    entryContext?.source !== 'insight' &&
    entryContext?.source !== 'more' &&
    !isLongImageFormat(entryContext?.productFormat);
  const deckFlowSteps: ContentFlowStep[] | null = (() => {
    if (!deckCreateTaskEnabled) return null;
    if (deckCreateMode === 'edit') {
      return [
        { id: 'brief', label: '创建任务', tab: 'brief', required: true },
        { id: 'ppt', label: '编辑幻灯片', tab: 'ppt-design', required: true },
        { id: 'team', label: '意见收集', tab: 'team', required: true },
      ];
    }
    const built =
      flowSteps ??
      buildContentFlowSteps(
        resolvedFlowEntry ?? 'brief',
        {
          insight: flowProgress.insight,
          brief: flowProgress.brief,
          literature: flowProgress.literature,
          storyline: flowProgress.storyline,
          outline: flowProgress.outline,
          articleOutline: flowProgress.articleOutline,
          longImageOutline: flowProgress.longImageOutline,
          ppt: flowProgress.ppt,
          copy: flowProgress.copy,
          visual: flowProgress.visual,
          video: flowProgress.video,
          videoBrief: flowProgress.videoBrief,
          videoHero: flowProgress.videoHero,
          videoStoryboard: flowProgress.videoStoryboard,
          videoFrames: flowProgress.videoFrames,
          team: flowProgress.team,
        },
        entryContext?.source,
        entryContext?.productFormat,
      );
    return built
      .filter((step) => step.id !== 'create')
      .map((step) =>
        step.id === 'brief'
          ? { ...step, label: '创建任务' }
          : step.id === 'ppt'
            ? { ...step, label: '生成幻灯' }
            : step
      );
  })();
  useEffect(() => {
    if (!deckCreateTaskEnabled || state.active) return;
    onFillTaskProposal?.();
  }, [deckCreateTaskEnabled, state.active, onFillTaskProposal]);
  const hideContentFlowNav = entryContext?.source === 'insight' || entryContext?.source === 'more';
  const showPreviewTabs =
    imageStudioMode ||
    Boolean(previewFile && !isGeneratedImagePreview) ||
    reviewerMode ||
    !hideContentFlowNav;
  const [selectedCopyRevisionIndex, setSelectedCopyRevisionIndex] = useState<number | null>(null);
  const [previewHistoryId, setPreviewHistoryId] = useState<string | null>(null);
  const [restoredFrom, setRestoredFrom] = useState<string | null>(null);
  const [majorVersions, setMajorVersions] = useState(PPT_MAJOR_VERSION_SEED);
  const [slideVersionId, setSlideVersionId] = useState('current');
  const [pptInspector, setPptInspector] = useState<PptInspectorMode | null>(null);
  const closePptInspector = () => {
    const trigger = document.querySelector<HTMLButtonElement>('[aria-controls="creator-ppt-inspector"][aria-expanded="true"]');
    setPptInspector(null);
    trigger?.focus();
  };
  const [pptSwitchTemplateOpen, setPptSwitchTemplateOpen] = useState(false);
  const [longImageSwitchTemplateOpen, setLongImageSwitchTemplateOpen] = useState(false);
  const [imageVersionId, setImageVersionId] = useState('current');
  const [imageDownloadOpen, setImageDownloadOpen] = useState(false);
  const [thumbCollapsed, setThumbCollapsed] = useState(false);
  const [thumbWidth, setThumbWidth] = useState(92);
  const thumbWidthRef = useRef(92);
  const [draggingThumbIndex, setDraggingThumbIndex] = useState<number | null>(null);
  const [dropThumbIndex, setDropThumbIndex] = useState<number | null>(null);
  const [pptAddMenu, setPptAddMenu] = useState<{ afterIndex: number; x: number; y: number } | null>(null);
  const [pptStockPickerAfter, setPptStockPickerAfter] = useState<number | null>(null);

  useEffect(() => {
    if (!pptAddMenu) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPptAddMenu(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pptAddMenu]);

  const thumbDragMovedRef = useRef(false);
  const resizeThumbs = (next: number) => {
    const width = Math.min(220, Math.max(72, Math.round(next)));
    thumbWidthRef.current = width;
    setThumbWidth(width);
    return width;
  };
  const onThumbResizePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget;
    const workspace = handle.closest<HTMLElement>('.creator-ppt-workspace');
    const startX = event.clientX;
    const startWidth = thumbWidthRef.current;
    handle.setPointerCapture(event.pointerId);
    workspace?.classList.add('is-thumb-resizing');
    const move = (ev: PointerEvent) => {
      const width = Math.min(220, Math.max(72, Math.round(startWidth + ev.clientX - startX)));
      thumbWidthRef.current = width;
      workspace?.style.setProperty('--ppt-thumb-column', `${width}px`);
      handle.setAttribute('aria-valuenow', String(width));
    };
    const end = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', end);
      handle.removeEventListener('pointercancel', end);
      workspace?.classList.remove('is-thumb-resizing');
      setThumbWidth(thumbWidthRef.current);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  };
  const onThumbResizeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 24 : 8;
    if (event.key === 'ArrowRight') resizeThumbs(thumbWidthRef.current + step);
    else if (event.key === 'ArrowLeft') resizeThumbs(thumbWidthRef.current - step);
    else if (event.key === 'Home') resizeThumbs(72);
    else if (event.key === 'End') resizeThumbs(220);
    else return;
    event.preventDefault();
  };
  const pptPreviewRef = useRef<SelectableSvgPreviewHandle>(null);
  const selectedHistory = majorVersions.find((version) => version.id === previewHistoryId) ?? null;
  const recommendStageLiterature =
    deckCreateTaskEnabled && !reviewerMode && !selectedHistory ? onRecommendLiterature : undefined;
  const historyDepth = selectedHistory?.depth ?? 0;

  const switchPptTemplates = useMemo(() => {
    const map = new Map<string, PptBuiltinTemplate>();
    for (const item of [BLANK_PPT_TEMPLATE, ...morePptTemplates]) {
      map.set(item.id, item);
    }
    return [...map.values()];
  }, [morePptTemplates]);
  const switchLongImageTemplates = useMemo(() => {
    const map = new Map<string, PptBuiltinTemplate>();
    const toPicker = (item: ImageBuiltinTemplate): PptBuiltinTemplate => ({
      id: item.id,
      name: item.name,
      description: item.description,
      styleTag: item.styleHint,
      variantIndex: 0,
      gradient: item.gradient,
      accent: item.accent,
      previewUrl: item.previewImg,
      isBlank: item.isBlank,
    });
    for (const item of [BLANK_IMAGE_TEMPLATE, ...moreImageTemplates]) {
      map.set(item.id, toPicker(item));
    }
    return [...map.values()];
  }, [moreImageTemplates]);

  const openSwitchPptTemplate = () => {
    if (isGenerating) {
      toast('请等待当前 AI 生成完成');
      return;
    }
    if (!pptOutline) {
      toast('请先确认页面脚本，再切换模板');
      setState((prev) => ({ ...prev, active: 'ppt-outline' }));
      return;
    }
    setPptSwitchTemplateOpen(true);
  };

  const openSwitchLongImageTemplate = () => {
    if (isGenerating) {
      toast('请等待当前 AI 生成完成');
      return;
    }
    if (!longImageOutline) {
      toast('请先生成并确认长图大纲，再切换模板');
      setState((prev) => ({ ...prev, active: 'long-image-outline' }));
      return;
    }
    setLongImageSwitchTemplateOpen(true);
  };

  const applySwitchPptTemplate = (templateId: string) => {
    setPptSwitchTemplateOpen(false);
    const tpl = switchPptTemplates.find((item) => item.id === templateId);
    onConfirmPptDesigns(isBlankPptTemplate(tpl) ? 'no-template' : 'template', templateId);
  };

  const applySwitchLongImageTemplate = (templateId: string) => {
    setLongImageSwitchTemplateOpen(false);
    onSwitchLongImageTemplate(templateId);
  };

  const previewOutline = useMemo(() => {
    if (!pptOutline || historyDepth === 0) return pptOutline;
    return {
      ...pptOutline,
      chapters: pptOutline.chapters.slice(
        0,
        Math.max(1, pptOutline.chapters.length - historyDepth)
      ),
    };
  }, [historyDepth, pptOutline]);
  const previewSlides = useMemo(() => {
    if (!pptResult || historyDepth === 0) return pptResult?.slides || [];
    return pptResult.slides.slice(0, Math.max(1, pptResult.slides.length - historyDepth));
  }, [historyDepth, pptResult]);
  const promoMedicalPpt =
    entryContext?.source === 'promo' && (entryContext.productFormat || 'PPT') === 'PPT';
  const creatorActivePageIndex = Math.min(creatorPptPageIndex, Math.max(previewSlides.length - 1, 0));
  const liveSlide = previewSlides[creatorActivePageIndex] || previewSlides[0];
  const pageVersions = useMemo(() => [
    ...pageModificationTasks
      .filter((task) => task.slideSnapshot)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((task, index) => ({
        id: task.id,
        label: `V${index + 1}`,
        prompt: task.prompt,
        status: task.status,
        slide: task.slideSnapshot!,
      })),
    ...(liveSlide ? [{
      id: 'current',
      label: '当前',
      prompt: '当前页面版本',
      status: 'current' as const,
      slide: liveSlide,
    }] : []),
  ], [pageModificationTasks, liveSlide]);
  const activePageVersion = pageVersions.find((version) => version.id === slideVersionId) || pageVersions.at(-1);
  const creatorActiveSlide = activePageVersion?.slide || liveSlide;
  const pptLanguage = getLang();
  const activeSlideIssues = useMemo(() => state.active === 'ppt-design' && creatorActiveSlide
    ? complianceHitsForSlide(creatorActiveSlide, promoMedicalPpt, pptLanguage)
    : [], [state.active, promoMedicalPpt, creatorActiveSlide, pptLanguage]);
  const visiblePptInspector = pptInspector === 'compliance' && !activeSlideIssues.length ? null : pptInspector;
  const revisedCopyIndex = useMemo(
    () => findCopyIndexForRevision(copies, copyRevisionBase, copyRevisions),
    [copies, copyRevisionBase, copyRevisions]
  );

  useEffect(() => {
    setMajorVersions(PPT_MAJOR_VERSION_SEED);
    setPreviewHistoryId(null);
  }, [selectedPptVersionId, pptVersions[0]?.id]);

  useEffect(() => {
    setSlideVersionId('current');
  }, [creatorPptPageIndex, pptPageVersionEpoch]);

  useEffect(() => {
    if (state.active !== 'ppt-design' || (pptInspector === 'compliance' && !activeSlideIssues.length)) {
      setPptInspector(null);
    }
  }, [state.active, pptInspector, activeSlideIssues.length]);

  useEffect(() => {
    setImageVersionId('current');
    setImageDownloadOpen(false);
  }, [imagePageVersionEpoch, openedFile?.id]);

  const imageVersions = [
    ...[...imageModificationTasks]
      .filter((task) => task.imageSnapshot)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((task, index) => ({
        id: task.id,
        label: `V${index + 1}`,
        prompt: task.prompt,
        url: task.imageSnapshot!,
      })),
    ...(previewFile?.contentUrl
      ? [
          {
            id: 'current',
            label: '当前',
            prompt: '当前图片版本',
            url: previewFile.contentUrl,
          },
        ]
      : []),
  ];
  const activeImageVersion =
    imageVersions.find((version) => version.id === imageVersionId) ||
    imageVersions[imageVersions.length - 1];
  const viewingHistoricalImage =
    imageVersionId !== 'current' &&
    imageVersions.some((version) => version.id === imageVersionId && version.id !== 'current');
  const previewedImageItem =
    previewFile && activeImageVersion?.url
      ? {
          ...previewFile,
          contentUrl: activeImageVersion.url,
          title:
            activeImageVersion.label === '当前'
              ? previewFile.title
              : `${previewFile.title} · ${activeImageVersion.label}`,
        }
      : previewFile;
  const selectableImageZoom = useImagePreviewZoom(
    `${previewedImageAssetKey || 'image'}-${imageVersionId}-${(previewedImageItem?.contentUrl || '').length}`,
  );

  useEffect(() => {
    if (selectedCopyRevisionIndex !== null && selectedCopyRevisionIndex !== revisedCopyIndex) {
      setSelectedCopyRevisionIndex(null);
    }
  }, [revisedCopyIndex, selectedCopyRevisionIndex]);

  const restoreHistoryVersion = () => {
    if (!selectedHistory) return;
    if (state.active === 'ppt-outline' && previewOutline) {
      onPptOutlineChange(previewOutline);
    }
    if (state.active === 'ppt-design' && previewSlides.length) {
      onRollbackPptSlides(previewSlides);
      onDiscardPptPageVersions();
    }
    const restoredDepth = selectedHistory.depth;
    setMajorVersions((prev) => {
      const index = prev.findIndex((item) => item.id === selectedHistory.id);
      if (index < 0) return prev;
      const kept = prev.slice(0, index).map((item) => ({
        ...item,
        depth: Math.max(0, item.depth - restoredDepth),
      }));
      return [
        ...kept,
        {
          id: 'major-latest',
          label: '当前',
          time: '刚刚',
          depth: 0,
        },
      ];
    });
    setRestoredFrom(selectedHistory.label);
    setPreviewHistoryId(null);
    setSlideVersionId('current');
    toast(`已回溯到该版本`);
  };

  const teamReviewButton = (contentType: TeamContentType) => (
    reviewerMode ? null : (
    <div className="team-review-strip">
      <NextStepButton
        secondary
        type="button"
        disabled={teamModificationInProgress}
        onClick={() => !teamModificationInProgress && onOpenTeamReview(contentType)}
      >
        {teamModificationInProgress ? '意见收集中...' : '提交团队意见收集'}
      </NextStepButton>
    </div>
    )
  );

  const renderDetail = () => {
    const k = state.active;
    const submitComplianceCheck = () => {
      if (!k) return;
      const requestedAt = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        complianceRequests: { ...prev.complianceRequests, [k]: requestedAt },
      }));
      toast('已提交合规检查');
    };
    if (entryContext?.source === 'more') {
      return (
        <AiVideoStudio
          projectName={taskTitle || '认识尿白蛋白'}
          selectedId={aiVideoFocus?.id ?? null}
          selectedLabel={aiVideoFocus?.label ?? null}
          onSelect={onAiVideoFocus ?? (() => undefined)}
          onBack={onExitVideoStudio ?? (() => undefined)}
          onExport={() => onExportVideoStudio?.()}
          onClipsChange={onAiVideoClipsChange}
          onBind={onBindAiVideoStudio}
        />
      );
    }
    if (!k) {
      if (reviewerMode) {
        return (
          <div className="detail-card">
            <h4>暂无待审内容</h4>
            <div className="small">运营尚未在本任务中生成可审阅的成品，请联系内容运营同学。</div>
          </div>
        );
      }
      if (entryContext?.source === 'insight') {
        return (
          <div className="image-studio-empty">
            <span className="image-studio-empty-icon" aria-hidden>
              <ImagePlus className="h-6 w-6" />
            </span>
            <h2>您已进入海报制作工作台页面</h2>
            <p>
              可以先和千问讨论创意，上传图片听取建议，或直接描述想生成的画面。
            </p>
          </div>
        );
      }
      if (entryContext?.source === 'poster-plan-b') {
        return (
          <div className="detail-card content-flow-task-card meeting-welcome-card">
            <h4>系列海报任务已创建</h4>
            <ol className="content-flow-start-steps">
              <li className="content-flow-start-step">
                <span className="content-flow-start-index" aria-hidden>
                  1
                </span>
                <div className="content-flow-start-body">
                  <p>先填写主KV需求并生成主KV，后续新海报将沿用这套视觉风格。</p>
                  <div className="content-flow-start-actions">
                    <NextStepButton type="button" onClick={() => onFillTaskProposal?.()}>
                      填写主KV需求
                    </NextStepButton>
                    <button data-action="secondary" type="button" className="btn soft" onClick={() => onOpenVisualReference?.()}>
                      添加视觉参考
                    </button>
                  </div>
                </div>
              </li>
            </ol>
          </div>
        );
      }
      if (entryContext?.source === 'poster') {
        return (
          <MeetingWelcomePanel
            onOpenTaskProposal={() => onFillTaskProposal?.()}
          />
        );
      }
      if (entryContext?.source === 'evidence' || entryContext?.source === 'case') {
        return (
          <div className="detail-card content-flow-task-card">
            <h4>任务已创建</h4>
            <ol className="content-flow-start-steps">
              <li className="content-flow-start-step">
                <span className="content-flow-start-index" aria-hidden>
                  1
                </span>
                <div className="content-flow-start-body">
                  <p>
                    {entryContext?.source === 'case'
                      ? '您请上传病例信息、点评示例、参考知识等相关内容，并填写任务提案。'
                      : '您可以先上传目标解读文献，作为本次学术证据解读的依据，并填写任务提案。'}
                  </p>
                  <div className="content-flow-start-actions">
                    <button data-action="secondary" type="button" className="btn primary" onClick={() => onOpenAddEvidenceMaterial?.()}>
                      添加材料
                    </button>
                    <NextStepButton type="button" onClick={() => onFillTaskProposal?.()}>
                      填写任务提案
                    </NextStepButton>
                  </div>
                </div>
              </li>
              <li className="content-flow-start-step">
                <span className="content-flow-start-index" aria-hidden>
                  2
                </span>
                <div className="content-flow-start-body">
                  <p>可以打开已有文件，针对已有文件进行进一步编辑。</p>
                  <div className="content-flow-start-actions">
                    <button data-action="secondary" type="button" className="btn soft" onClick={onOpenLocalFile}>
                      <FolderOpen className="h-4 w-4" />
                      打开本地文件
                    </button>
                  </div>
                </div>
              </li>
            </ol>
          </div>
        );
      }
      if (entryContext?.source === 'promo') {
        const promoPpt = (entryContext.productFormat || 'PPT') === 'PPT';
        if (promoPpt) {
          // 创建任务入口已并入「创建任务」页滑动开关，不再展示从0到1/打开已有文件卡片。
          return null;
        }
        return (
          <div className="detail-card content-flow-task-card task-creation">
            <section className="task-creation-start">
              <h4>创建任务</h4>
              <NextStepButton secondary type="button" onClick={() => onOpenInsightStep?.()}>话题洞察</NextStepButton>
            </section>
            <div className="task-creation-alternatives">
              <div>
                <NextStepButton secondary type="button" aria-describedby="task-creation-brief-help" onClick={() => onFillTaskProposal?.()}>
                  填写任务提案
                </NextStepButton>
                <p id="task-creation-brief-help">自行设定受众、内容目标和篇幅。</p>
              </div>
              <div>
                <button data-action="secondary" type="button" aria-describedby="task-creation-file-help" onClick={onOpenLocalFile}>
                  <FolderOpen size={15} aria-hidden />
                  打开本地文件
                </button>
                <p id="task-creation-file-help">选择电脑里的文件，进入演示预览。</p>
              </div>
            </div>
          </div>
        );
      }
      return (
        <div className="detail-card content-flow-task-card">
          <h4>任务已创建</h4>
          <p className="small content-flow-task-hint">
            {entryContext?.source === 'poster-plan-b'
                ? '填写主KV需求并生成主KV后，可上传文件或直接填写新海报信息。'
              : entryContext?.source === 'poster'
                ? '从主KV开始制作系列会议海报与串场PPT。'
                : entryContext?.source === 'insight'
                    ? '请添加参考知识或品牌策略，以便生成话题洞察。'
                    : '您可以先上传品牌策略或其他参考文献进行话题洞察；也可以直接上传 brief，开启 PPT 从零到一的制作流程。当然，您也可以选择打开本地文件，基于本地文件进行在线编辑。'}
          </p>
          <div className="preview-entry-actions" style={{ marginTop: 12 }}>
            <button data-action="secondary" type="button" className="btn soft" onClick={onOpenLocalFile}>
              <FolderOpen className="h-4 w-4" />
              打开本地文件
            </button>
          </div>
        </div>
      );
    }

    if (reviewerMode && reviewerAllowedTabs?.length && !reviewerAllowedTabs.includes(k)) {
      return (
        <div className="detail-card">
          <h4>审阅内容加载中</h4>
          <div className="small">正在切换到对应产物视图…</div>
        </div>
      );
    }

    const veevaSubmitBtn = (quickText = '提交当前选中内容到Veeva Vault审批:') =>
      reviewerMode ? null : (
        <NextStepButton
          secondary
          type="button"
          style={{ marginTop: 8 }}
          onClick={() => fillQuick(quickText)}
        >
          提交 Veeva Vault 审批
        </NextStepButton>
      );

    const teamAndVeevaActions = (contentType: TeamContentType, veevaQuick?: string) => (
      <>
        {teamReviewSupported(contentType, state.active) && teamReviewButton(contentType)}
        {veevaSubmitBtn(veevaQuick)}
      </>
    );

    const exportAllPptPages = (slides: PptSlide[]) => {
      if (!slides.length) {
        toast('暂无可导出的 PPT 页面');
        return;
      }
      const deckTitle = (pptResult?.title || pptOutline?.title || 'PPT')
        .replace(/[\\/:*?"<>|]/g, '-')
        .replace(/\s+/g, ' ')
        .trim() || 'PPT';
      slides.forEach((slide, index) => {
        const pageNo = slide.page || index + 1;
        const slideTitle = (slide.title || '')
          .replace(/[\\/:*?"<>|]/g, '-')
          .replace(/\s+/g, ' ')
          .trim();
        setTimeout(() => {
          void downloadPreviewImage(
            slideToPreviewUrl(slide),
            `${deckTitle}-第${pageNo}页${slideTitle ? `-${slideTitle}` : ''}`
          ).catch(() => toast(`第 ${pageNo} 页导出失败，请重试。`));
        }, index * 200);
      });
      toast(`正在导出 ${slides.length} 页 PPT`);
    };

    switch (k) {
      case 'insight':
        if (topicInsightReportText.trim()) {
          const insightHtml = ensureTopicInsightHtml(topicInsightReportText);
          const titleMatch = insightHtml.match(/^<h1>([\s\S]*?)<\/h1>\s*/);
          const titleHtml = titleMatch?.[1] ?? '话题洞察';
          const bodyHtml = titleMatch ? insightHtml.slice(titleMatch[0].length) : insightHtml;
          return (
            <div className="workspace-surface-panel topic-insight-preview-panel">
              <div className="topic-insight-title-row">
                <h1 dangerouslySetInnerHTML={{ __html: titleHtml }} />
                <div className="topic-insight-title-actions">
                  <button
                    data-action="secondary"
                    type="button"
                    className="btn primary topic-insight-copy-btn"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(htmlToPlainText(insightHtml));
                        toast('话题洞察已复制');
                      } catch {
                        toast('复制失败，请手动选择文本复制');
                      }
                    }}
                  >
                    一键复制
                  </button>
                  <NextStepButton
                    type="button"
                    onClick={() => onFillTaskProposal?.()}
                  >
                    填写任务提案
                  </NextStepButton>
                </div>
              </div>
              <div
                className="topic-insight-markdown"
                dangerouslySetInnerHTML={{ __html: bodyHtml }}
              />
            </div>
          );
        }
        if (!topics.length && !hotInsightReport) {
          return (
            <div className="detail-card content-flow-task-card">
              <h4>话题洞察</h4>
              <p className="small content-flow-task-hint">
                您可以上传品牌策略或其他参考知识，基于以上知识形成话题洞察。
              </p>
              <div className="content-flow-start-actions" style={{ marginTop: 12 }}>
                <button data-action="secondary" type="button" className="btn primary" onClick={() => onOpenReferenceMaterials?.()}>
                  上传参考素材
                </button>
                <NextStepButton type="button" onClick={() => onGenerateInsightReport?.()}>
                  生成话题洞察报告
                </NextStepButton>
              </div>
            </div>
          );
        }
        if (hotInsightReport) {
          return (
            <HotInsightReportPanel
              report={hotInsightReport}
              insightSummary={insightSummary}
              topics={topics}
              selectedTopics={selectedTopics}
              setSelectedTopics={setSelectedTopics}
              copyCountPerTopic={copyCountPerTopic}
              setCopyCountPerTopic={setCopyCountPerTopic}
              onDownload={onDownloadInsightReport}
              onRunCopy={() => runCopy(undefined, { copiesPerTopic: copyCountPerTopic })}
              onExpandTopics={expandTopics}
              openDetail={openDetail}
              fillQuick={fillQuick}
            />
          );
        }
        return (
          <>
            <div className="detail-card">
              <h4>话题洞察详情</h4>
              <div className="small">{insightSummary || '基于默认素材与 DeepSeek 生成。'}</div>
            </div>
            <label className="option" style={{ marginBottom: '10px' }}>
              <input
                type="checkbox"
                checked={selectedTopics.length > 0 && selectedTopics.every((x) => x)}
                onChange={(e) => setSelectedTopics(topics.map(() => e.target.checked))}
              />
              <div><strong>全选</strong></div>
            </label>
            {topics.map((t, i) => (
              <label
                key={i}
                className="option content-tile"
                onClick={() =>
                  openDetail(
                    t.title,
                    `来源：${t.source}<br>推荐理由：${t.reason}`
                  )
                }
              >
                <input
                  type="checkbox"
                  onClick={(e) => e.stopPropagation()}
                  checked={selectedTopics[i] ?? false}
                  onChange={(e) => {
                    const newSelected = [...selectedTopics];
                    newSelected[i] = e.target.checked;
                    setSelectedTopics(newSelected);
                  }}
                />
                <div>
                  <strong>{t.title}</strong>
                  <div className="small">{t.reason}</div>
                </div>
              </label>
            ))}
            <div className="copy-generate-options">
              <label className="copy-per-topic-control">
                <span className="small">每话题生成</span>
                <select
                  className="copy-per-topic-select"
                  value={copyCountPerTopic}
                  onChange={(e) => setCopyCountPerTopic(Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <span className="small">篇文案</span>
              </label>
            </div>
            <div className="quick-row">
              <NextStepButton
                onClick={() => runCopy(undefined, { copiesPerTopic: copyCountPerTopic })}
              >
                基于选中话题生成文案
              </NextStepButton>
              <button data-action="secondary" className="btn" onClick={() => expandTopics()}>
                拓展话题
              </button>
            </div>
          </>
        );

      case 'topic-recommendation':
        if (!recommendedTopics.length) {
          return (
            <div className="detail-card">
              <h4>话题推荐</h4>
              <div className="small">当未上传热点洞察素材并选择「使用已有素材继续」后，推荐话题将展示在此。</div>
              <NextStepButton
                style={{ marginTop: 12 }}
                onClick={() => runTopicInsightAgent('基于素材生成话题洞察')}
              >
                开始话题洞察
              </NextStepButton>
            </div>
          );
        }
        return (
          <TopicRecommendationPanel
            items={recommendedTopics}
            selectedTopics={selectedTopics}
            setSelectedTopics={setSelectedTopics}
            onRunCopy={() => runCopy()}
            onStartPptFlow={onStartPptFlow}
            onStartVisualFlow={onStartVisualFlow}
            openDetail={openDetail}
          />
        );

      case 'literature':
        return (
          <LiteratureRecommendBody
            results={literatureResults}
            searching={literatureSearching}
            addedIds={addedLiteratureIds}
            onAdd={onAddLiteratureToTask}
            onResearch={onResearchLiterature}
          />
        );

      case 'storyline':
        return (
          <StorylinePanel
            readOnly={Boolean(selectedHistory)}
            value={storylineContent || ''}
            onChange={(text) => onStorylineChange?.(text)}
            onRegenerate={onStorylineChange && !reviewerMode ? () => {
              onStorylineChange(storylineMockForLang(generationLangs.storyline));
              toast('已重新生成故事线');
            } : undefined}
            onRecommendLiterature={recommendStageLiterature}
            nextLabel={
              entryContext?.productFormat === '推文'
                ? '生成图文大纲'
                : entryContext?.productFormat === '长图'
                  ? '生成长图大纲'
                  : '生成页面脚本'
            }
            onNext={() =>
              fillQuick(outlineCommandFromEvidenceFormat(entryContext?.productFormat || 'PPT'))
            }
            onSubmitCompliance={promoMedicalPpt ? submitComplianceCheck : undefined}
            outlineLang={generationLangs?.outline}
            onOutlineLangChange={
              onGenerationLangChange ? (lang) => onGenerationLangChange('outline', lang) : undefined
            }
          />
        );

      case 'meeting-template-brief': {
        const materials = meetingMaterials || emptyMeetingMaterials();
        return (
          <MeetingTemplateBriefPanel
            brief={materials.templateBrief}
            onChange={(update) =>
              onMeetingMaterialsChange?.((prev) => ({
                ...prev,
                templateBrief:
                  typeof update === 'function' ? update(prev.templateBrief) : update,
              }))
            }
            onGenerate={() => fillQuick('生成会议模板')}
          />
        );
      }

      case 'meeting-templates': {
        const materials = meetingMaterials || emptyMeetingMaterials();
        const posterUrl = materials.templatePosterUrl || MEETING_POSTER_TEMPLATE_URL;
        const pptSlides = materials.templatePptSlides || MEETING_PPT_TEMPLATE_SLIDES;
        return (
          <MeetingTemplatesPanel
            posterUrl={posterUrl}
            pptSlides={pptSlides}
            tab={materials.templateTab || 'poster'}
            onTabChange={(tab) => onMeetingMaterialsChange?.((prev) => ({ ...prev, templateTab: tab }))}
            onAddSession={() => onAddMeetingSession?.()}
            outdatedPosterCount={materials.sessions.filter((session) =>
              session.posterUpdateReasons?.includes('template')
            ).length}
            outdatedPptCount={materials.sessions.filter((session) =>
              session.pptUpdateReasons?.includes('template')
            ).length}
            onRefreshSessionMaterials={() => {
              const session = materials.sessions.find(
                (item) => item.posterUpdateReasons?.length || item.pptUpdateReasons?.length
              );
              if (!session) return;
              const tab = session.posterUpdateReasons?.length ? 'poster' : 'ppt';
              onMeetingMaterialsChange?.((prev) => ({
                ...prev,
                currentSessionId: session.id,
                showAllSessions: false,
                sessionTab: tab,
                infoFormOpen: false,
              }));
              onOpenMeetingSessions?.({ tab });
            }}
            onEditPoster={() =>
              onOpenMeetingCanvasEditor?.(posterUrl, { kind: 'meeting-poster', source: 'template' }, parseSvgFromDataUrl(posterUrl))
            }
            onImportPoster={onImportLocalPoster}
            onEditPpt={(index) => {
              const slide = pptSlides[index];
              if (slide) {
                onOpenMeetingCanvasEditor?.(
                  slideToPreviewUrl(slide),
                  { kind: 'meeting-ppt', source: 'template', index },
                  slide.svg
                );
              }
            }}
            onImportPpt={onImportLocalPpt}
            onToast={toast}
            workspaceElementId={workspaceElementId}
            onWorkspaceElementSelect={onWorkspaceElementSelect}
          />
        );
      }

      case 'meeting-sessions': {
        const materials = meetingMaterials || emptyMeetingMaterials();
        return (
          <MeetingSessionsPanel
            sessions={materials.sessions}
            currentSessionId={materials.currentSessionId}
            tab={materials.sessionTab}
            onAddSession={() => onAddMeetingSession?.()}
            onPosterRatioChange={(ratio) => {
              onMeetingMaterialsChange?.((prev) => ({
                ...prev,
                sessions: prev.sessions.map((session) =>
                  session.id === prev.currentSessionId ? { ...session, posterRatio: ratio } : session
                ),
              }));
            }}
            onUploadInfo={() => {
              const session = currentMeetingSession(materials);
              if (!session?.name.trim()) {
                toast('请填写场次名称');
                return;
              }
              onApplyMeetingInfo?.(meetingInfoForSession(session.name), 'upload');
            }}
            onSessionNameChange={(name) =>
              onMeetingMaterialsChange?.((prev) => ({
                ...prev,
                sessions: prev.sessions.map((session) =>
                  session.id === prev.currentSessionId ? { ...session, name } : session
                ),
              }))
            }
            onGeneratePoster={() => fillQuick('生成会议海报')}
            onGeneratePpt={() => fillQuick('生成串场幻灯')}
            onRegeneratePoster={() => onRegenerateCurrentMeetingArtifact?.('poster')}
            onRegeneratePpt={() => onRegenerateCurrentMeetingArtifact?.('ppt')}
            onEditPoster={() => {
              const session = currentMeetingSession(materials);
              if (session?.posterUrl) {
                onOpenMeetingCanvasEditor?.(
                  session.posterUrl,
                  { kind: 'meeting-poster', source: 'session' },
                  parseSvgFromDataUrl(session.posterUrl)
                );
              }
            }}
            onImportPoster={onImportLocalPoster}
            onEditPpt={(index) => {
              const session = currentMeetingSession(materials);
              const slide = session?.pptSlides?.[index];
              if (slide) {
                onOpenMeetingCanvasEditor?.(
                  slideToPreviewUrl(slide),
                  { kind: 'meeting-ppt', source: 'session', index },
                  slide.svg
                );
              }
            }}
            onImportPpt={onImportLocalPpt}
            onToast={toast}
            workspaceElementId={workspaceElementId}
            onWorkspaceElementSelect={onWorkspaceElementSelect}
          />
        );
      }

      case 'poster-plan-b': {
        const planState = posterPlanB || emptyPosterPlanB();
        return (
          <PosterPlanBPanel
            state={planState}
            productName={selectedProduct?.name || '未选择产品'}
            onChange={(next) => onPosterPlanBChange?.(next)}
            onGenerate={() => onGeneratePosterPlanB?.()}
            onOpenKv={() => onOpenPosterPlanBMainKv?.()}
            onOpenNew={() => onStartNewPosterPlanB?.()}
            onOpenPoster={(requestId) => onOpenPosterPlanBResult?.(requestId)}
            structuredBrief
          />
        );
      }

      case 'poster-plan-c': {
        const planState = posterPlanC || emptyPosterPlanC();
        return (
          <PosterPlanBPanel
            state={planState}
            productName={selectedProduct?.name || '未选择产品'}
            onChange={(next) => onPosterPlanCChange?.(next)}
            onGenerate={() => onGeneratePosterPlanC?.()}
            onOpenKv={
              planState.route === 'kv' ? () => onOpenPosterPlanCMainKv?.() : undefined
            }
            onOpenNew={() => onStartNewPosterPlanC?.()}
            onOpenPoster={(requestId) => onOpenPosterPlanCResult?.(requestId)}
            workspaceLabel="Plan C"
            sourceMode={planState.route === 'kv' ? 'kv' : 'direct'}
          />
        );
      }

      case 'brief':
        if (preferContentBrief && contentBrief) {
          return (
            <ContentBriefPanel
              brief={contentBrief}
              variant={
                entryContext?.source === 'evidence' || entryContext?.source === 'case'
                  ? 'evidence'
                  : 'default'
              }
              hiddenFields={hiddenEvidenceBriefFields(entryContext?.source)}
              englishHiddenFields={
                entryContext?.source === 'promo' && (entryContext?.productFormat || 'PPT') === 'PPT'
                  ? ['notes', 'narrative']
                  : []
              }
              createTaskSwitch={deckCreateTaskEnabled}
              deckCreateMode={deckCreateMode}
              onDeckCreateModeChange={onDeckCreateModeChange}
              onOpenExistingPpt={onOpenExistingPpt}
              onChange={(next) => onContentBriefChange?.(next)}
              onNotify={toast}
              storylineLang={generationLangs?.storyline}
              onStorylineLangChange={
                onGenerationLangChange ? (lang) => onGenerationLangChange('storyline', lang) : undefined
              }
              onUploadFiles={(files) => onUploadBrief?.(files)}
              targetMaterials={targetMaterials}
              onUploadTargetMaterials={onUploadTargetMaterials}
              onRemoveTargetMaterial={onRemoveTargetMaterial}
              onRecommendLiterature={recommendStageLiterature}
              nextLabel={isLongImageFormat(entryContext?.productFormat) ? '生成长图大纲' : undefined}
              onNext={() =>
                entryContext?.source === 'evidence' || entryContext?.source === 'case'
                  ? onGenerateEvidenceOutline?.()
                  : isLongImageFormat(entryContext?.productFormat)
                    ? fillQuick('生成长图大纲')
                    : onOpenStoryline?.()
              }
            />
          );
        }
        if (flowEntry === 'posterPlanB' || entryContext?.source === 'poster-plan-b') {
          const planState = posterPlanB || emptyPosterPlanB();
          return (
            <PosterPlanBKvBriefPanel
              state={planState}
              productName={selectedProduct?.name || '未选择产品'}
              onChange={(next) => onPosterPlanBChange?.(next)}
              onGenerate={() => onGeneratePosterPlanBKv?.()}
              onUseUploadedKv={(fileName, dataUrl) =>
                onUseUploadedPosterPlanBKv?.(fileName, dataUrl)
              }
              title="填写主KV需求"
              prioritizeExistingKv
              showProductName={false}
              fixedKvCount={4}
            />
          );
        }
        if (conferenceMeetingMode) {
          const meetingState = meetingMaterials || emptyMeetingMaterials();
          return (
            <PosterPlanBKvBriefPanel
              state={meetingState}
              productName={selectedProduct?.name || '未选择产品'}
              onChange={(next) => onMeetingMaterialsChange?.(next)}
              onGenerate={() => onGenerateMeetingKv?.()}
              onUseUploadedKv={(fileName, dataUrl) =>
                onUseUploadedMeetingKv?.(fileName, dataUrl)
              }
              prioritizeExistingKv
              title="填写主KV需求"
              showProductName={false}
              fixedKvCount={4}
            />
          );
        }
        if (
          flowEntry === 'posterPlanCKv' ||
          flowEntry === 'posterPlanCDirect' ||
          entryContext?.source === 'poster-plan-c'
        ) {
          const proposal = meetingMaterials?.taskProposal ?? emptyMeetingTaskProposal();
          return (
            <MeetingTaskProposalPanel
              proposal={proposal}
              onChange={(next: MeetingTaskProposal) =>
                onMeetingMaterialsChange?.((prev) => ({ ...prev, taskProposal: next }))
              }
              onGenerateKv={() =>
                entryContext?.source === 'poster-plan-c'
                  ? onStartPosterPlanCKvRoute?.()
                  : fillQuick('生成主KV')
              }
              onGenerateDirect={
                entryContext?.source === 'poster-plan-c'
                  ? () => onStartPosterPlanCDirectRoute?.()
                  : undefined
              }
            />
          );
        }
        if (!contentBrief) {
          return (
            <div className="detail-card">
              <h4>填写 / 上传任务提案</h4>
              <div className="small">
                这是从 0 到 1 生成 PPT 的必要步骤。可直接填写任务提案，或上传已有提案。
              </div>
              <div className="quick-row" style={{ marginTop: 12 }}>
                <NextStepButton type="button" onClick={() => onFillTaskProposal?.()}>
                  填写任务提案
                </NextStepButton>
                <BriefUploadButton onFiles={(files) => onUploadBrief?.(files)} />
              </div>
            </div>
          );
        }
        return (
          <ContentBriefPanel
            brief={contentBrief}
            variant={
              entryContext?.source === 'evidence' || entryContext?.source === 'case'
                ? 'evidence'
                : 'default'
            }
            hiddenFields={hiddenEvidenceBriefFields(entryContext?.source)}
            englishHiddenFields={
              entryContext?.source === 'promo' && (entryContext?.productFormat || 'PPT') === 'PPT'
                ? ['notes', 'narrative']
                : []
            }
            createTaskSwitch={deckCreateTaskEnabled}
            deckCreateMode={deckCreateMode}
            onDeckCreateModeChange={onDeckCreateModeChange}
            onOpenExistingPpt={onOpenExistingPpt}
            onChange={(next) => onContentBriefChange?.(next)}
            onNotify={toast}
            storylineLang={generationLangs?.storyline}
            onStorylineLangChange={
              onGenerationLangChange ? (lang) => onGenerationLangChange('storyline', lang) : undefined
            }
            onUploadFiles={(files) => onUploadBrief?.(files)}
            targetMaterials={targetMaterials}
            onUploadTargetMaterials={onUploadTargetMaterials}
            onRemoveTargetMaterial={onRemoveTargetMaterial}
            onRecommendLiterature={recommendStageLiterature}
            nextLabel={isLongImageFormat(entryContext?.productFormat) ? '生成长图大纲' : undefined}
            onNext={() =>
              entryContext?.source === 'evidence' || entryContext?.source === 'case'
                ? onGenerateEvidenceOutline?.()
                : isLongImageFormat(entryContext?.productFormat)
                  ? fillQuick('生成长图大纲')
                  : onOpenStoryline?.()
            }
          />
        );

      case 'copy':
        if (scriptContent.trim() || flowEntry === 'script') {
          if (!scriptContent.trim() && !reviewerMode) {
            return (
              <div className="detail-card">
                <h4>话术总结</h4>
                <div className="small">请在对话中输入「生成话术」。</div>
                <NextStepButton type="button" style={{ marginTop: 12 }} onClick={() => fillQuick('生成话术')}>
                  生成话术
                </NextStepButton>
              </div>
            );
          }
          return (
            <div className="ppt-design-fit-panel">
              <ScriptEditor
                value={scriptContent}
                onChange={(text) => onScriptContentChange?.(text)}
                readOnly={reviewerMode}
                footerActions={
                  reviewerMode ? null : (
                    <>
                      <button
                        data-action="secondary"
                        type="button"
                        className="btn soft"
                        onClick={() => {
                          if (!scriptContent.trim()) {
                            toast('暂无可导出的话术');
                            return;
                          }
                          try {
                            exportPlainTextAsDocx(scriptContent, '话术总结');
                            toast('已导出 DOCX');
                          } catch {
                            toast('导出 DOCX 失败');
                          }
                        }}
                      >
                        导出 DOCX 文件
                      </button>
                      <NextStepButton
                        type="button"
                        disabled={teamModificationInProgress}
                        onClick={() => !teamModificationInProgress && onOpenTeamReview('copy')}
                      >
                        {teamModificationInProgress ? '意见收集中...' : '提交团队意见收集'}
                      </NextStepButton>
                      <NextStepButton
                        secondary
                        type="button"
                        onClick={() => fillQuick('提交当前话术到Veeva Vault审批:')}
                      >
                        提交 Veeva Vault 审批
                      </NextStepButton>
                    </>
                  )
                }
              />
            </div>
          );
        }
        if (!copies.length && !reviewerMode) {
          return (
            <div className="detail-card">
              <h4>文案生成</h4>
              <div className="small">请先生成话题洞察，再基于此生成文案。</div>
              <NextStepButton style={{ marginTop: 12 }} onClick={() => runCopy()}>
                生成文案
              </NextStepButton>
            </div>
          );
        }
        if (reviewerMode) {
          const revisionBase =
            copyRevisionBase ||
            copies[0]?.body ||
            teamResult?.after ||
            teamResult?.before ||
            '';
          if (!revisionBase.trim()) {
            return (
              <div className="detail-card">
                <h4>文案审阅</h4>
                <div className="small">当前任务中还没有可编辑的文案正文，请联系内容运营。</div>
              </div>
            );
          }
          const editText = latestCopyText(revisionBase, copyRevisions);
          return (
            <CopyRevisionDisplay
              key={
                copyRevisions.length
                  ? copyRevisions[copyRevisions.length - 1].id
                  : 'copy-base'
              }
              baseText={revisionBase}
              revisions={copyRevisions}
              editable
              editText={editText}
              role={userRole}
              onSave={onSaveCopyReview}
            />
          );
        }
        return (
          <>
            <div className="detail-card">
              <h4>文案生成详情</h4>
              <div className="small">
                已生成 {copies.length} 篇文案，按 {groupCopiesByTopic(copies).length} 个话题分类。
                {copyRevisions.length > 0 && revisedCopyIndex >= 0
                  ? ' 带「有修改」标记的文案可点击查看修改详情。'
                  : ' 点击编辑或勾选进入团队修改。'}
              </div>
            </div>
            <label className="option" style={{ marginBottom: '10px' }}>
              <input
                type="checkbox"
                checked={selectedCopies.length > 0 && selectedCopies.every((x) => x)}
                onChange={(e) => setSelectedCopies(copies.map(() => e.target.checked))}
              />
              <div><strong>全选</strong></div>
            </label>
            {groupCopiesByTopic(copies).map((group) => (
              <div key={group.topicTitle} className="copy-topic-group glass-card-subtle">
                <div className="copy-topic-group-head">
                  <strong>{group.topicTitle}</strong>
                  <span className="small">{group.items.length} 篇</span>
                </div>
                {group.items.map(({ copy: c, index: i }) => (
                  <label
                    key={`${group.topicTitle}-${i}`}
                    className="option content-tile copy-topic-item"
                    onClick={() => {
                      if (copyRevisions.length > 0 && i === revisedCopyIndex) {
                        setSelectedCopyRevisionIndex(i);
                        return;
                      }
                      setSelectedCopyRevisionIndex(null);
                      setEditingCopy(c.body);
                      setShowCopyEditModal(true);
                    }}
                  >
                    <input
                      type="checkbox"
                      onClick={(e) => e.stopPropagation()}
                      checked={selectedCopies[i] ?? false}
                      onChange={(e) => {
                        const newSelected = [...selectedCopies];
                        newSelected[i] = e.target.checked;
                        setSelectedCopies(newSelected);
                      }}
                    />
                    <div>
                      <strong>{c.title}</strong>
                      <div className="small">{c.compliance}</div>
                      {copyRevisions.length > 0 && i === revisedCopyIndex && (
                        <span className="badge green" style={{ marginTop: 6 }}>
                          有修改，点击查看详情
                        </span>
                      )}
                    </div>
                  </label>
                ))}
              </div>
            ))}
            {copyRevisions.length > 0 && selectedCopyRevisionIndex === revisedCopyIndex && (
              <CopyRevisionDisplay
                baseText={copyRevisionBase || copies[revisedCopyIndex]?.body || ''}
                revisions={copyRevisions}
              />
            )}
            <div className="quick-row" style={{ marginTop: '10px' }}>
              <NextStepButton secondary onClick={() => fillQuick('生成图片')}>生成图片</NextStepButton>
              <NextStepButton secondary onClick={() => fillQuick('生成视频')}>生成视频</NextStepButton>
              <NextStepButton secondary onClick={() => fillQuick('生成PPT')}>生成PPT</NextStepButton>
            </div>
            {teamAndVeevaActions('copy')}
          </>
        );

      case 'rich-text':
        return (
          <div className="ppt-design-fit-panel">
            <RichTextEditor
              value={richTextContent || WORKSPACE_MOCK_RICH_TEXT}
              onChange={onRichTextChange}
            />
            <div className="content-submit-actions">
              <button
                data-action="secondary"
                type="button"
                className="btn soft"
                onClick={() => toast('已开始导出 DOCX 文件')}
              >
                导出docx文件
              </button>
              {!reviewerMode && (
                <>
                  <NextStepButton
                    type="button"
                    disabled={teamModificationInProgress}
                    onClick={() => !teamModificationInProgress && onOpenTeamReview('rich-text')}
                  >
                    {teamModificationInProgress ? '意见收集中...' : '提交团队意见收集'}
                  </NextStepButton>
                  <NextStepButton
                    secondary
                    type="button"
                    onClick={() => fillQuick('提交当前图文内容到Veeva Vault审批:')}
                  >
                    提交 Veeva Vault 审批
                  </NextStepButton>
                </>
              )}
            </div>
          </div>
        );

      case 'team': {
        const invitations = promoPptTask && !reviewerMode && reviewProgress.invited > 0 ? (
          <section className={`detail-card review-invitations${teamResult ? '' : ' workspace-surface-panel'}`} aria-label="意见收集进度">
            <div className="submission-heading"><h4>意见收集</h4><span>{`已收到 ${reviewProgress.completed} / ${reviewProgress.invited} 份意见`}</span></div>
            <ul>
              {matchingReviews.map((task) => (
                <li key={task.id}>
                  <div><strong>{task.assigneeName}</strong><small>{ROLE_PROFILES[task.assigneeRole].dept}</small></div>
                  <time dateTime={task.deadline}>{`截止 ${task.deadline.replace('T', ' ').slice(0, 16)}`}</time>
                  <span>{collectTaskStatusLabel(task.status)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null;
        const invitationActions = invitations && (
          <button data-action="secondary" type="button" className="btn soft" onClick={() => onOpenTeamReview('ppt')}>再次邀请</button>
        );
        if (!teamResult) {
          return (
            <div className="flow-stage">
              {invitations || <div className="detail-card workspace-surface-panel">
                <h4>团队修改</h4>
                <div className="small">在对话中提交团队意见收集邀请，或点击「进入团队修改」由 AI 整合反馈。</div>
              </div>}
              {invitationActions && <footer className="stage-dock">{invitationActions}</footer>}
            </div>
          );
        }
        return (
          <div className="flow-stage">
            <div className="workspace-surface-panel team-results-sheet">
              {invitations}
              <div className="detail-card">
                <h4>团队修改详情</h4>
                <div className="small">
                  内容类型：<strong>{TEAM_CONTENT_LABELS[teamResult.contentType || 'copy']}</strong>
                  {teamResult.contentTitle ? ` · ${teamResult.contentTitle}` : ''}
                </div>
                <div className="small" style={{ marginTop: 6 }}>{teamResult.summary}</div>
              </div>
              {copyRevisions.length > 0 && (
                <CopyRevisionDisplay
                  baseText={copyRevisionBase || teamResult.before}
                  revisions={copyRevisions}
                />
              )}
              <div
                className="copy-preview content-tile"
                onClick={() => openDetail('修改前', teamResult.before.replace(/\n/g, '<br>'))}
              >
                <strong>修改前</strong>
                <p>{teamResult.before}</p>
              </div>
              <div
                className="copy-preview content-tile"
                onClick={() =>
                  openDetail(
                    '修改后',
                    `${teamResult.after.replace(/\n/g, '<br>')}<br><br>变更：${teamResult.changes?.join('；') || ''}`
                  )
                }
              >
                <strong>修改后</strong>
                <p>{teamResult.after.slice(0, 120)}…</p>
                {(teamResult.changes || []).map((ch, i) => (
                  <span key={i} className="badge green">
                    {ch}
                  </span>
                ))}
              </div>
            </div>
            <footer className="stage-dock">
              <NextStepButton secondary onClick={() => fillQuick('生成图片')}>生成图片</NextStepButton>
              <NextStepButton secondary onClick={() => fillQuick('生成视频')}>生成视频</NextStepButton>
              <NextStepButton secondary onClick={() => fillQuick('生成PPT')}>生成PPT</NextStepButton>
              {invitationActions || (promoPptTask ? null : veevaSubmitBtn())}
            </footer>
          </div>
        );

      }
      case 'visual': {
        const hasGenerated = generatedImages.length > 0;
        if (reviewerMode) {
          return (
            <ReviewerVisualPanel
              images={generatedImages}
              placeholderDataUrl={posterPlaceholder}
              onEditImage={onOpenImageEditor}
            />
          );
        }
        const displayImages = hasGenerated ? generatedImages : [posterData];
        const { origins: alignedOrigins, statuses: alignedStatuses } = alignImageReviewArrays(
          generatedImages,
          imageReviewOrigins,
          imageReviewStatuses
        );
        const selection = hasGenerated
          ? selectedImages.length === generatedImages.length
            ? selectedImages
            : generatedImages.map((_, i) => i === 0)
          : [];
        return (
          <>
            <div className="detail-card">
              <h4>图片生成详情</h4>
              <div className="small">
                {hasGenerated
                  ? `已生成 ${generatedImages.length} 张配图，按 ${groupImagesByCopy(generatedImages, generatedImageMeta).length} 篇文案分类。`
                  : '尚未生成配图，以下为示意预览。请先在对话中生成图片，并说明每个文案想生成几张。'}
              </div>
            </div>
            {hasGenerated && (
              <OpsImageReviewPanel
                images={generatedImages}
                origins={alignedOrigins}
                statuses={alignedStatuses}
                onAccept={onAcceptImageReview}
                onReject={onRejectImageReview}
                onAcceptAll={onAcceptAllImageReviews}
                onRejectAll={onRejectAllImageReviews}
              />
            )}
            {hasGenerated && (
              <label className="option" style={{ marginBottom: '10px' }}>
                <input
                  type="checkbox"
                  checked={selection.length > 0 && selection.every((x) => x)}
                  onChange={(e) => setSelectedImages(generatedImages.map(() => e.target.checked))}
                />
                <div><strong>全选</strong></div>
              </label>
            )}
            {hasGenerated
              ? groupImagesByCopy(generatedImages, generatedImageMeta).map((group) => (
                  <div
                    key={`${group.copyIndex}:${group.copyTitle}`}
                    className="copy-image-group glass-card-subtle"
                  >
                    <div className="copy-image-group-head">
                      <strong>{group.copyTitle}</strong>
                      <span className="small">{group.items.length} 张</span>
                    </div>
                    {group.items.map(({ dataUrl: img, index: idx }) => (
                      <label
                        key={idx}
                        className="option generated-img-option copy-image-item"
                        style={{ marginBottom: '10px' }}
                      >
                        <input
                          type="checkbox"
                          checked={selection[idx] ?? false}
                          onChange={(e) => {
                            const next = [...selection];
                            next[idx] = e.target.checked;
                            setSelectedImages(next);
                          }}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <div
                          className="generated-img-wrap content-tile"
                          onClick={() => onOpenImageEditor(img, idx)}
                        >
                          {alignedStatuses[idx] === 'pending' && (
                            <span className="img-review-badge">待采纳</span>
                          )}
                          {alignedStatuses[idx] === 'rejected' && (
                            <span className="img-review-badge rejected">已恢复原图</span>
                          )}
                          <img className="generated-img" src={img} alt={`生成的图片 ${idx + 1}`} />
                          {alignedStatuses[idx] === 'pending' && (
                            <div
                              className="img-review-inline-actions"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                data-action="primary"
                                type="button"
                                className="btn primary"
                                onClick={() => onAcceptImageReview(idx)}
                              >
                                采纳
                              </button>
                              <button
                                data-action="quiet"
                                type="button"
                                className="btn soft"
                                onClick={() => onRejectImageReview(idx)}
                              >
                                恢复原图
                              </button>
                            </div>
                          )}
                        </div>
                      </label>
                    ))}
                  </div>
                ))
              : displayImages.map((img, idx) => (
              <label
                key={idx}
                className="option generated-img-option"
                style={{ marginBottom: '10px' }}
              >
                <div
                  className="generated-img-wrap content-tile"
                  onClick={() => onOpenImageEditor(img, idx)}
                >
                  <img className="generated-img" src={img} alt={`生成的图片 ${idx + 1}`} />
                </div>
              </label>
            ))}
            {hasGenerated && (
              <>
                <div className="visual-action-strip">
                  <button
                    data-action="secondary"
                    type="button"
                    className="btn"
                    style={{ width: '100%' }}
                    onClick={() => fillQuick('请重新生成一版更清爽、更少营销感的图片:')}
                  >
                    重新生成
                  </button>
                </div>
                {teamAndVeevaActions('visual', '提交当前图片和文案到Veeva Vault审批:')}
              </>
            )}
          </>
        );
      }

      case 'video-script':
      case 'video-render':
        if (reviewerMode && !videoVersions.length && videoResult) {
          return (
            <>
              <div className="detail-card detail-card-ppt-outline">
                <h4>{videoResult.title}</h4>
                <div className="small">脚本已生成，成片尚未合成。</div>
              </div>
              <div className="detail-card">
                <h4>分镜列表</h4>
                <ol>
                  {videoResult.segments.map((s, i) => (
                    <li key={i}>
                      <strong>{s.time}</strong> {s.scene}
                    </li>
                  ))}
                </ol>
              </div>
            </>
          );
        }
        if (!videoVersions.length && videoResult) {
          return (
            <>
              <div className="detail-card detail-card-ppt-outline">
                <h4>{videoResult.title}</h4>
                <div className="small">视频脚本已生成，右侧可查看分镜内容。</div>
              </div>
              <div className="detail-card">
                <h4>分镜脚本</h4>
                <ol className="insight-bullet-list" style={{ paddingLeft: 18 }}>
                  {videoResult.segments.map((s, i) => (
                    <li key={`${s.time}-${i}`}>
                      <strong>{s.time}</strong> {s.scene}
                      <div className="small" style={{ marginTop: 4 }}>
                        旁白：{s.narration}
                      </div>
                      {s.compliance && (
                        <div className="small" style={{ marginTop: 2 }}>
                          合规：{s.compliance}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
              <div className="quick-row">
                <button data-action="secondary" type="button" className="btn soft" onClick={() => onOpenVideoScriptEditor()}>
                  编辑脚本
                </button>
                <NextStepButton type="button" onClick={() => fillQuick('生成视频')}>
                  生成视频
                </NextStepButton>
              </div>
            </>
          );
        }
        if (!videoVersions.length) {
          return (
            <div className="detail-card">
              <h4>视频生成</h4>
              <div className="small">在对话中说「直接生成视频」，或补充主题后一键生成视频方案。</div>
              <NextStepButton
                type="button"
                style={{ marginTop: 12 }}
                onClick={() => fillQuick('直接生成视频')}
              >
                直接生成视频
              </NextStepButton>
            </div>
          );
        }
        if (reviewerMode) {
          const selectedVideo = videoVersions.find((v) => v.id === selectedVideoVersionId) || videoVersions[0];
          return (
            <>
              <div className="detail-card detail-card-ppt-design">
                <h4>视频预览</h4>
                <div className="small">{selectedVideo.name}</div>
              </div>
              <VideoPreviewPlayer version={selectedVideo} />
            </>
          );
        }
        return (
          <>
            <div className="detail-card detail-card-ppt-design">
              <h4>视频预览</h4>
              <div className="small">{`共 ${videoVersions.length} 套方案`}</div>
              <div className="quick-row" style={{ marginTop: 10 }}>
                <button data-action="primary" type="button" className="btn primary" onClick={onExportMergedVideos}>
                  合并导出已勾选视频
                </button>
              </div>
            </div>
            <div className="video-version-grid">
              {videoVersions.map((v, index) => (
                <div
                  key={v.id}
                  className={`video-version-card ${selectedVideoVersionId === v.id ? 'selected' : ''} ${draggingVideoId === v.id ? 'is-dragging' : ''}`}
                  draggable
                  onDragStart={(e) => {
                    onVideoDragStart(v.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', v.id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const dragId = e.dataTransfer.getData('text/plain') || draggingVideoId;
                    if (dragId) onVideoDrop(dragId, v.id);
                    onVideoDragStart(null);
                  }}
                  onDragEnd={() => onVideoDragStart(null)}
                  onClick={() => onSelectVideoVersion(v)}
                >
                  <div className="video-version-controls" onClick={(e) => e.stopPropagation()}>
                    <label className="video-version-check">
                      <input
                        type="checkbox"
                        checked={selectedVideoIds.includes(v.id)}
                        onChange={(e) => onToggleVideoSelection(v.id, e.target.checked)}
                      />
                      合并
                    </label>
                    <span className="video-drag-handle" title="拖拽调整顺序">拖拽 #{index + 1}</span>
                  </div>
                  <div onClick={(e) => e.stopPropagation()}>
                    <VideoPreviewPlayer version={v} />
                  </div>
                  <div className="video-version-meta">
                    <strong>{v.name}</strong>
                    <div className="small">
                      {v.styleTag} · {v.duration}
                      {v.isDemo ? ' · 演示' : ''}
                    </div>
                    <div className="quick-row" style={{ marginTop: 10 }} onClick={(e) => e.stopPropagation()}>
                      <button data-action="secondary" type="button" className="btn soft" onClick={() => onOpenVideoScriptEditor(v.id)}>
                        修改视频脚本
                      </button>
                      <button data-action="secondary" type="button" className="btn soft" onClick={() => onRegenerateVideoVersion(v.id)}>
                        重新生成视频
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {teamAndVeevaActions('video', '提交当前版本到Veeva Vault审批')}
          </>
        );

      case 'ppt-outline':
        if (!pptOutline) {
          return (
            <div className="flow-stage">
              <div className="detail-card workspace-surface-panel">
                <h4>页面脚本</h4>
                <div className="small">
                  {reviewerMode
                    ? '当前任务还没有页面脚本，请联系内容运营。'
                    : '在对话中说「生成 PPT」，确认受众与场景后将在此查看各页大纲卡片。'}
                </div>
              </div>
              {!reviewerMode && (
                <div className="stage-dock">
                  <NextStepButton type="button" onClick={onStartPptFlow}>开始生成 PPT</NextStepButton>
                </div>
              )}
            </div>
          );
        }
        return (
          <div className="ppt-outline-tab-layout ppt-script-layout">
            <PptOutlineEditor
              showGenerateFooter={false}
              citationHint="循证引用仅来自参考文献。"
              variant="inline"
              outline={previewOutline || pptOutline}
              onChange={onPptOutlineChange}
              onGenerateDesigns={() => fillQuick('生成PPT')}
              onRegenerateOutline={onRegeneratePptOutline}
              selectedTemplateId={selectedPptTemplateId}
              templates={pptTemplateOptions}
              moreTemplates={morePptTemplates}
              onSelectTemplate={onSelectPptTemplate}
              isGenerating={isGenerating}
              reviewerMode={reviewerMode}
              onSaveOutlineReview={onSavePptOutlineReview}
              onSubmitCompliance={promoMedicalPpt ? submitComplianceCheck : undefined}
              storylineContent={storylineContent}
              onNotify={toast}
              brand={brand}
              onRecommendLiterature={recommendStageLiterature}
              onRecommendPageLiterature={onRecommendPageLiterature}
              markCompliance={promoMedicalPpt}
            />
            {!reviewerMode && (
              <PptOutlineGenerateFooter
                isGenerating={isGenerating}
                onGenerateDesigns={() => fillQuick('生成PPT')}
                hasExistingPpt={pptOutlineChangeSummary?.hasExistingPpt}
                changedPageCount={pptOutlineChangeSummary?.changedCount ?? 0}
                outlineHasChanges={pptOutlineChangeSummary?.hasChanges}
                templateChanged={pptOutlineChangeSummary?.templateChanged}
                onGenerateChangedPages={() => fillQuick('只生成修改页PPT')}
                onRegenerateAll={() => fillQuick('全部重新生成PPT')}
                pptLang={generationLangs?.ppt}
                onPptLangChange={
                  onGenerationLangChange ? (lang) => onGenerationLangChange('ppt', lang) : undefined
                }
              />
            )}
          </div>
        );

      case 'article-outline':
        if (!articleOutline) {
          return (
            <div className="detail-card">
              <h4>推文大纲</h4>
              <div className="small">
                {reviewerMode
                  ? '当前任务中还没有推文大纲。'
                  : '在对话中说「生成图文大纲」，将在此查看推文章节卡片。'}
              </div>
              {!reviewerMode && (
              <NextStepButton
                type="button"
                style={{ marginTop: 12 }}
                onClick={() => fillQuick('生成图文大纲')}
              >
                生成图文大纲
              </NextStepButton>
              )}
            </div>
          );
        }
        return (
          <div className="ppt-outline-tab-layout">
            <ArticleOutlineEditor
              outline={articleOutline}
              onChange={onArticleOutlineChange}
              onRegenerateOutline={onRegenerateArticleOutline}
              onGenerateArticle={reviewerMode ? undefined : onGenerateArticle}
              isGenerating={isGenerating}
            />
          </div>
        );

      case 'long-image-outline': {
        if (!longImageOutline) {
          return (
            <div className="detail-card">
              <h4>长图大纲</h4>
              <div className="small">
                {reviewerMode
                  ? '当前任务中还没有长图大纲。'
                  : '在对话中说「生成长图大纲」，将在此查看各页大纲卡片，并选择图片模板。'}
              </div>
              {!reviewerMode && (
                <NextStepButton
                  type="button"
                  style={{ marginTop: 12 }}
                  onClick={() => fillQuick('生成长图大纲')}
                >
                  生成长图大纲
                </NextStepButton>
              )}
            </div>
          );
        }
        const toImagePicker = (item: ImageBuiltinTemplate): PptBuiltinTemplate => ({
          id: item.id,
          name: item.name,
          description: item.description,
          styleTag: item.styleHint,
          variantIndex: 0,
          gradient: item.gradient,
          accent: item.accent,
          previewUrl: item.previewImg,
          isBlank: item.isBlank,
        });
        return (
          <div className="ppt-outline-tab-layout">
            <PptOutlineEditor
              variant="inline"
              outline={longImageOutline}
              onChange={onLongImageOutlineChange}
              onGenerateDesigns={() => onGenerateLongImage()}
              onRegenerateOutline={onRegenerateLongImageOutline}
              selectedTemplateId={selectedLongImageTemplateId}
              templates={longImageTemplateOptions.map(toImagePicker)}
              moreTemplates={moreImageTemplates.map(toImagePicker)}
              onSelectTemplate={(id) => onSelectLongImageTemplate(id)}
              isGenerating={isGenerating}
              reviewerMode={reviewerMode}
              showGenerateFooter={false}
              templateHeading="选择图片模板"
              showAudienceSummary
              onNotify={toast}
            />
            {!reviewerMode && (
              <div className="ppt-outline-tab-foot stage-dock">
                <span className="content-submit-actions-spacer" aria-hidden />
                <PptOutlineGenerateFooter
                  isGenerating={isGenerating}
                  generateLabel="按模板生成长图"
                  onGenerateDesigns={() => onGenerateLongImage()}
                />
              </div>
            )}
          </div>
        );
      }

      case 'ppt-design': {
        if (reviewerMode) {
          const slide = previewSlides[reviewerPptPageIndex] || previewSlides[0];
          if (!slide) {
            return (
              <div className="detail-card">
                <h4>暂无 PPT 页面</h4>
                <div className="small">当前任务尚未包含可审阅的 PPT 成品。</div>
              </div>
            );
          }
          return (
            <div className="reviewer-ppt-stage">
              <div className="reviewer-ppt-stage-head">
                <strong>{`第 ${slide.page ?? reviewerPptPageIndex + 1} 页`}</strong>
                <span>{slide.title}</span>
              </div>
              <div className="reviewer-ppt-slide-canvas">
                <img src={slideToPreviewUrl(slide)} alt={slide.title} />
              </div>
            </div>
          );
        }
        if (!pptVersions.length) {
          return (
            <div className="flow-stage">
              <div className="detail-card workspace-surface-panel">
                <h4>PPT 生成</h4>
                <div className="small">
                  确认页面脚本后即可生成 PPT。
                </div>
                <button
                  data-action="primary"
                  type="button"
                  className="btn soft"
                  style={{ marginTop: 12 }}
                  onClick={() => setState((prev) => ({ ...prev, active: 'ppt-outline' }))}
                >
                  前往页面脚本
                </button>
                <div className="ppt-local-actions">
                  <button
                    data-action="secondary"
                    type="button"
                    className="btn"
                    onClick={() => onImportLocalPpt?.()}
                  >
                    导入本地版本
                  </button>
                  <button
                    data-action="quiet"
                    type="button"
                    className="btn soft"
                    disabled={isGenerating}
                    onClick={openSwitchPptTemplate}
                  >
                    切换PPT模板
                  </button>
                </div>
              </div>
            </div>
          );
        }
        const singleVersion = pptVersions.length <= 1;
        const reviewsComplete = reviewProgress.invited > 0 && reviewProgress.completed === reviewProgress.invited;
        const viewingHistoricalVersion =
          slideVersionId !== 'current' &&
          pageVersions.some((version) => version.id === slideVersionId && version.id !== 'current');
        const canReorderThumbs = !selectedHistory && !reviewerMode;
        const showThumbInsert = canReorderThumbs && !viewingHistoricalVersion;
        const canDeleteThumbs = showThumbInsert && previewSlides.length > 1;
        const renderThumbInsert = (afterIndex: number) =>
          showThumbInsert ? (
            <div className={`creator-ppt-thumb-insert${pptAddMenu?.afterIndex === afterIndex ? ' is-open' : ''}`}>
              <button
                data-action="quiet" data-icon-only
                type="button"
                className="creator-ppt-thumb-insert-btn"
                title={afterIndex < 0 ? '在开头新增页面' : `在第 ${afterIndex + 1} 页后新增页面`}
                aria-label={afterIndex < 0 ? '在开头新增页面' : `在第 ${afterIndex + 1} 页后新增页面`}
                onClick={(event) => {
                  event.stopPropagation();
                  const rect = event.currentTarget.getBoundingClientRect();
                  setPptAddMenu((prev) =>
                    prev?.afterIndex === afterIndex
                      ? null
                      : {
                          afterIndex,
                          x: Math.round(rect.right + 8),
                          y: Math.round(rect.top + rect.height / 2),
                        }
                  );
                }}
              >
                +
              </button>
            </div>
          ) : null;
        const currentMajorMinors: VersionMenuItem[] =
          pageVersions.length > 1
            ? pageVersions.map((version) => ({
                id: version.id,
                label: version.id === 'current' ? '当前' : version.label.replace(/^V/i, ''),
                title: version.prompt,
                meta: version.prompt,
                kind: 'minor' as const,
              }))
            : [];
        const timelineItems: VersionMenuItem[] = [
          ...majorVersions.map((version) => {
            const restored = Boolean(restoredFrom && version.id === 'major-latest');
            return {
              id: version.id,
              label: version.label,
              title: restored
                ? `当前大版本（回溯自 ${restoredFrom}）· ${version.time}`
                : `大版本 ${version.label} · ${version.time}`,
              meta: restored ? `回溯自 ${restoredFrom} · ${version.time}` : version.time,
              kind: 'major' as const,
            };
          }),
          ...currentMajorMinors,
          ...(!singleVersion ? pptVersions.map((version) => ({
            kind: 'design' as const,
            id: `design:${version.id}`,
            label: version.name,
            meta: version.styleTag,
            cover: version.coverDataUrl,
            selected: version.id === selectedPptVersionId,
            disabled: Boolean(selectedHistory) || viewingHistoricalVersion,
          })) : []),
        ];
        const timelineActiveId =
          previewHistoryId || (currentMajorMinors.length ? slideVersionId : 'major-latest');
        const selectTimelineVersion = (id: string) => {
          const design = pptVersions.find((version) => `design:${version.id}` === id);
          if (design) {
            onSelectPptVersion(design);
            return;
          }
          const major = majorVersions.find((item) => item.id === id);
          if (major) {
            setPreviewHistoryId(major.depth === 0 ? null : major.id);
            if (major.depth === 0) setSlideVersionId('current');
            return;
          }
          setPreviewHistoryId(null);
          setSlideVersionId(id);
        };
        const restorePageVersion = () => {
          const task = pageModificationTasks.find((item) => item.id === activePageVersion?.id && item.slideSnapshot);
          if (!task) {
            toast('未找到可回溯的版本任务');
            return;
          }
          onRestorePageVersion(task);
          setSlideVersionId('current');
        };
        const hasPreview = Boolean(pptResult && creatorActiveSlide);
        const previewToolbar = (
          <PptPreviewToolbar
            page={hasPreview ? {
              hasNotes: Boolean(creatorActiveSlide.speakerNotes?.trim()),
              version: viewingHistoricalVersion ? activePageVersion?.label : undefined,
            } : undefined}
            versions={timelineItems}
            activeVersionId={timelineActiveId}
            onVersionChange={selectTimelineVersion}
            inspector={visiblePptInspector}
            onToggleInspector={(panel) => setPptInspector((open) => open === panel ? null : panel)}
            issueCount={activeSlideIssues.length}
            onSubmitCompliance={hasPreview || promoMedicalPpt ? submitComplianceCheck : undefined}
            onEdit={!selectedHistory && !viewingHistoricalVersion ? () => onOpenPptSlideEditor(creatorActivePageIndex) : undefined}
            onRestore={!selectedHistory && viewingHistoricalVersion && activePageVersion?.id !== 'current' ? restorePageVersion : undefined}
            onSwitchTemplate={!reviewerMode ? openSwitchPptTemplate : undefined}
            onRegenerate={!singleVersion ? () => fillQuick('生成设计') : undefined}
            onImport={onImportLocalPpt}
            onExport={() => exportAllPptPages(viewingHistoricalVersion
              ? previewSlides.map((slide, index) => index === creatorActivePageIndex ? creatorActiveSlide : slide)
              : previewSlides)}
            readOnly={Boolean(selectedHistory) || viewingHistoricalVersion}
            isGenerating={isGenerating}
          />
        );
        return (
          <div className="flow-stage">
            <div className="workspace-surface-panel ppt-design-fit-panel ppt-deck-view" data-inspector-open={visiblePptInspector ? true : undefined}>
              {!(pptResult && creatorActiveSlide) && previewToolbar}
              {pptResult && creatorActiveSlide && (
                <div className="creator-ppt-preview-card">
                  <div
                    className={`creator-ppt-workspace${thumbCollapsed ? ' is-thumbs-collapsed' : ''}`}
                    style={{ '--ppt-thumb-column': thumbCollapsed ? '28px' : `${thumbWidth}px` } as CSSProperties}
                  >
                    <div className={`creator-ppt-thumb-rail${thumbCollapsed ? ' is-collapsed' : ''}`}>
                    <button
                      type="button"
                      className="creator-ppt-thumb-fold"
                      aria-expanded={!thumbCollapsed}
                      aria-controls="creator-ppt-thumbnails"
                      title={thumbCollapsed ? '展开缩略图' : '折叠缩略图'}
                      aria-label={thumbCollapsed ? '展开缩略图' : '折叠缩略图'}
                      onClick={() => setThumbCollapsed((collapsed) => !collapsed)}
                    >
                      {thumbCollapsed ? <ChevronRight size={14} strokeWidth={1.85} aria-hidden /> : <ChevronLeft size={14} strokeWidth={1.85} aria-hidden />}
                    </button>
                    <div id="creator-ppt-thumbnails" className="creator-ppt-thumbnails" role="group" aria-label="页面缩略图，可拖拽排序" hidden={thumbCollapsed}>
                      {renderThumbInsert(-1)}
                      {previewSlides.map((slide, index) => {
                        const commentCount = creatorPptComments.filter(
                          (comment) => comment.pageIndex === index
                        ).length;
                        const slideIssues = index === creatorActivePageIndex
                          ? activeSlideIssues
                          : complianceHitsForSlide(slide, promoMedicalPpt, pptLanguage);
                        return (
                          <Fragment key={`ppt-thumb-${index}`}>
                          <div
                            className={[
                              'creator-ppt-thumb-item',
                              creatorActivePageIndex === index ? 'is-active' : '',
                              draggingThumbIndex === index ? 'is-dragging' : '',
                              dropThumbIndex === index && draggingThumbIndex !== index
                                ? 'is-drop-target'
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                          >
                          <button
                            type="button"
                            draggable={canReorderThumbs}
                            aria-current={creatorActivePageIndex === index ? 'page' : undefined}
                            aria-label={`第 ${slide.page ?? index + 1} 页，${slide.title}${slideIssues.length ? '，含合规问题' : ''}${commentCount ? `，${commentCount} 条批注` : ''}`}
                            className={creatorActivePageIndex === index ? 'active' : ''}
                            title={slide.title}
                            onKeyDown={(event) => {
                              if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
                              if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
                              event.preventDefault();
                              const next = index + (event.key === 'ArrowDown' ? 1 : -1);
                              const rail = event.currentTarget.closest('.creator-ppt-thumbnails');
                              const thumbnails = rail?.querySelectorAll<HTMLButtonElement>(
                                ':scope > .creator-ppt-thumb-item > button'
                              );
                              if (thumbnails?.[next]) {
                                thumbnails[next].focus();
                                onCreatorPptPageChange(next);
                              }
                            }}
                            onDragStart={(event) => {
                              if (!canReorderThumbs) {
                                event.preventDefault();
                                return;
                              }
                              thumbDragMovedRef.current = false;
                              setDraggingThumbIndex(index);
                              setDropThumbIndex(null);
                              event.dataTransfer.effectAllowed = 'move';
                              event.dataTransfer.setData('text/plain', String(index));
                            }}
                            onDragOver={(event) => {
                              if (!canReorderThumbs || draggingThumbIndex == null) return;
                              event.preventDefault();
                              event.dataTransfer.dropEffect = 'move';
                              if (dropThumbIndex !== index) setDropThumbIndex(index);
                            }}
                            onDragLeave={() => {
                              setDropThumbIndex((prev) => (prev === index ? null : prev));
                            }}
                            onDrop={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              if (!canReorderThumbs) return;
                              const raw = event.dataTransfer.getData('text/plain');
                              const fromIndex = Number(
                                raw !== '' ? raw : draggingThumbIndex ?? Number.NaN
                              );
                              if (
                                Number.isFinite(fromIndex) &&
                                fromIndex >= 0 &&
                                fromIndex < previewSlides.length &&
                                fromIndex !== index
                              ) {
                                thumbDragMovedRef.current = true;
                                onReorderCreatorPptSlides(fromIndex, index);
                              }
                              setDraggingThumbIndex(null);
                              setDropThumbIndex(null);
                            }}
                            onDragEnd={() => {
                              setDraggingThumbIndex(null);
                              setDropThumbIndex(null);
                            }}
                            onClick={() => {
                              if (thumbDragMovedRef.current) {
                                thumbDragMovedRef.current = false;
                                return;
                              }
                              onCreatorPptPageChange(index);
                            }}
                          >
                            <span className="creator-ppt-thumbnail-page">
                              {slide.page ?? index + 1}
                            </span>
                            <span className="creator-ppt-thumbnail-frame">
                              <img
                                src={slideToPreviewUrl(slide)}
                                alt=""
                                draggable={false}
                              />
                              {slideIssues.length > 0 ? (
                                <span className="creator-ppt-thumbnail-compliance" title="含不合规内容" aria-label="含不合规内容" />
                              ) : null}
                            </span>
                            {commentCount > 0 && (
                              <span className="creator-ppt-thumbnail-comments">{commentCount}</span>
                            )}
                          </button>
                          {canDeleteThumbs ? (
                            <button
                              type="button"
                              className="creator-ppt-thumb-delete"
                              title={`删除第 ${slide.page ?? index + 1} 页`}
                              aria-label={`删除第 ${slide.page ?? index + 1} 页`}
                              onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                onDeleteCreatorPptSlide(index);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden />
                            </button>
                          ) : null}
                          </div>
                          {renderThumbInsert(index)}
                          </Fragment>
                        );
                      })}
                    </div>
                    <div
                      className="creator-ppt-thumb-resizer"
                      role="separator"
                      aria-orientation="vertical"
                      aria-label="调整缩略图宽度"
                      aria-valuemin={72}
                      aria-valuemax={220}
                      aria-valuenow={thumbWidth}
                      tabIndex={thumbCollapsed ? -1 : 0}
                      hidden={thumbCollapsed}
                      onPointerDown={onThumbResizePointerDown}
                      onKeyDown={onThumbResizeKeyDown}
                    />
                    </div>
                    {pptAddMenu
                      ? createPortal(
                          <>
                            <button
                              type="button"
                              className="creator-ppt-add-menu-backdrop"
                              aria-label="关闭新增页面菜单"
                              onClick={() => setPptAddMenu(null)}
                            />
                            <div
                              className="creator-ppt-add-menu"
                              role="menu"
                              style={{ left: pptAddMenu.x, top: pptAddMenu.y }}
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  onAddCreatorPptSlide(pptAddMenu.afterIndex);
                                  setPptAddMenu(null);
                                }}
                              >
                                新增空白页
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setPptStockPickerAfter(pptAddMenu.afterIndex);
                                  setPptAddMenu(null);
                                }}
                              >
                                插入常用幻灯
                              </button>
                            </div>
                          </>,
                          document.body
                        )
                      : null}
                    {pptStockPickerAfter != null
                      ? createPortal(
                          <Suspense fallback={null}>
                            <StockSlidePickerModal
                              open
                              onClose={() => setPptStockPickerAfter(null)}
                              onConfirm={(items) => {
                                if (!items.length) return;
                                onAddCreatorPptSlide(
                                  pptStockPickerAfter,
                                  items.map((item, offset) => brandKbItemToPptSlide(item, offset + 1))
                                );
                                setPptStockPickerAfter(null);
                              }}
                            />
                          </Suspense>,
                          document.body
                        )
                      : null}
                    <div className="creator-ppt-stage">
                      {previewToolbar}
                      <div className="creator-ppt-main">
                      <div className="creator-ppt-slide-canvas">
                        <SelectableSvgPreview
                          ref={pptPreviewRef}
                          fitSlide
                          key={`${creatorActiveSlide.page}-${creatorActivePageIndex}-${slideVersionId}-${pptPageVersionEpoch}-${(creatorActiveSlide.svg || creatorActiveSlide.imageUrl || '').length}`}
                          svgMarkup={creatorActiveSlide.svg}
                          imageSrc={slideToPreviewUrl(creatorActiveSlide)}
                          selectedId={viewingHistoricalVersion ? null : workspaceElementId}
                          disabled={Boolean(selectedHistory) || viewingHistoricalVersion}
                          hideToolbar
                          showImageMagicWand
                          onSelect={(selection) =>
                            onWorkspaceElementSelect(selection, creatorActivePageIndex)
                          }
                        />
                      </div>
                      <PptSlideInspector mode={visiblePptInspector} page={creatorActiveSlide.page ?? creatorActivePageIndex + 1}
                        notes={creatorActiveSlide.speakerNotes || ''} issues={activeSlideIssues}
                        readOnly={Boolean(selectedHistory) || viewingHistoricalVersion}
                        onNotesChange={(value) => onSpeakerNotesChange(creatorActivePageIndex, value)}
                        onClose={closePptInspector} />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <div className="content-submit-actions ppt-design-actions stage-dock" role="group" aria-label="审阅与提交">
              <NextStepButton secondary={reviewsComplete} type="button" className="team-action"
                disabled={teamModificationInProgress || Boolean(selectedHistory) || viewingHistoricalVersion}
                onClick={() => onOpenTeamReview('ppt')}>
                {teamModificationInProgress ? '意见收集中…' : '提交团队意见收集'}
              </NextStepButton>
              {!promoPptTask && (
                <NextStepButton secondary={!reviewsComplete} type="button" className="veeva-action"
                  disabled={Boolean(selectedHistory) || viewingHistoricalVersion}
                  title={reviewsComplete ? undefined : '可直接进入 Veeva 演示审批'}
                  onClick={() => fillQuick('提交当前选中内容到Veeva Vault审批:')}>
                  提交 Veeva Vault 审批
                </NextStepButton>
              )}
            </div>
          </div>
        );
      }

      case 'submit': {
        const selectedVideo = videoVersions.find((v) => v.id === selectedVideoVersionId);
        const posterRequest = previewPoster;
        const submitted = posterRequest ? posterRequest.veevaStatus === 'submitted' : Boolean(state.veevaConfirmed);
        const slides = pptResult?.slides.length;
        const content = selectedVideo?.name || posterRequest?.title || (slides ? `${pptResult?.title || taskTitle} · ${slides} 页` : taskTitle);
        return (
          <VeevaSubmissionPanel
            task={taskTitle}
            product={selectedProduct?.name}
            audience={contentBrief?.audience}
            content={content}
            references={taskCategoryMaterials(referenceMaterials, entryContext?.source).filter(isMaterialUsable)}
            checks={Object.keys(state.complianceRequests || {}).map((key) => tabNames[key as TabKey])}
            reviews={reviewProgress.invited ? `已收到 ${reviewProgress.completed} / ${reviewProgress.invited} 份意见` : teamResult ? '已汇总团队修改' : '尚未邀请审阅'}
            submitted={submitted}
            onConfirm={() => {
              if (posterPlanBMode && currentPosterPlanBRequest) onConfirmPosterPlanBVeeva?.();
              else if (posterPlanCMode && currentPosterPlanCRequest) onConfirmPosterPlanCVeeva?.();
              else {
                setState((prev) => ({ ...prev, veevaConfirmed: true }));
                toast('已完成演示提交');
              }
            }}
          />
        );
      }

      default:
        return null;
    }
  };

  if (!previewOpen) {
    return (
      <aside className="wpanel right collapsed">
        <button
          ref={previewToggleRef}
          type="button"
          className="context-sidebar-expand-tab"
          onClick={toggleFromPreview}
          title="展开预览"
          aria-label="展开预览"
          aria-expanded={false}
        >
          <Presentation className="h-[18px] w-[18px]" strokeWidth={2} />
          <span className="context-sidebar-expand-label">预览</span>
        </button>
      </aside>
    );
  }

  const collapsePreview = (
    <button
      ref={previewToggleRef}
      data-action="quiet" data-icon-only
      type="button"
      className="context-sidebar-collapse-btn"
      onClick={toggleFromPreview}
      title="收起预览"
      aria-label="收起预览"
      aria-expanded={true}
    >
      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={2.5} />
    </button>
  );

  if (intakePreview) {
    return (
      <aside className="wpanel right" aria-label="预览">
        <div className="detail">
          {collapsePreview}
          <p className="composer-intake-empty">{COMPOSER_INTAKE_PENDING}</p>
        </div>
      </aside>
    );
  }

  const hideAiVideoChrome = entryContext?.source === 'more' && !showPreviewTabs;
  return (
    <aside className="wpanel right" aria-label="预览">
      {hideAiVideoChrome ? null : <div className="right-head preview-navigation">
        {collapsePreview}
        {showPreviewTabs && (
          <div className="tabs">
            <div className="tabs-list">
              {imageStudioMode ? (
                <PosterStudioTabs
                  state={imageStudio || emptyImageStudio()}
                  onSelectCanvas={() =>
                    onImageStudioChange?.((prev) => ({ ...prev, activeTab: 'canvas' }))
                  }
                  onSelectTab={(productId) => onSelectImageStudioProduct?.(productId)}
                  onCloseTab={(productId) => onCloseImageStudioProduct?.(productId)}
                  onRename={(productId, title) => onPosterStudioRename?.(productId, title)}
                />
              ) : previewFile && !isGeneratedImagePreview ? (
                <span className="tab active">文件预览</span>
              ) : reviewerMode ? (
                visibleTabs.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`tab ${state.active === k ? 'active' : ''}`}
                    onClick={() => setState((prev) => ({ ...prev, active: k }))}
                  >
                    {tabNames[k]}
                  </button>
                ))
              ) : hideContentFlowNav ? null : (
                <ContentFlowNav
                  entry={resolvedFlowEntry ?? null}
                  progress={flowProgress}
                  activeTab={state.active}
                  currentStepId={conferenceFlowCurrentId}
                  source={entryContext?.source}
                  productFormat={entryContext?.productFormat}
                  steps={deckFlowSteps ?? flowSteps ?? meetingFlowSteps ?? undefined}
                  onSelect={onSelectFlowStep}
                />
              )}
            </div>
          </div>
        )}
        {onCompletePptReview && (
          <button
            type="button"
            data-action="primary"
            className="btn primary reviewer-ppt-complete"
            onClick={onCompletePptReview}
          >
            <Check className="h-4 w-4" aria-hidden />
            完成当前内容审阅
          </button>
        )}
      </div>}
      <div className={`detail${hideAiVideoChrome ? ' is-ai-video' : ''}`}>
        {selectedHistory && (
          <div className="preview-history-banner">
            <div>
              <strong>正在预览大版本 {selectedHistory.label}</strong>
              <span>{selectedHistory.time}</span>
            </div>
            <div className="preview-history-actions">
              <button data-action="secondary" type="button" className="btn primary" onClick={restoreHistoryVersion}>
                回溯到该版本
              </button>
            </div>
          </div>
        )}
        <div className={selectedHistory && state.active !== 'ppt-design' ? 'preview-history-readonly' : undefined}>
        <Suspense fallback={<p className="small" role="status">正在加载内容…</p>}>
        {imageStudioMode ? (
          state.active === 'submit' || state.active === 'team' ? (
            renderDetail()
          ) : (
            <PosterStudioCenter
              {...posterWorkspaceActions}
              state={imageStudio || emptyImageStudio()}
              onChange={onImageStudioChange ?? (()=>{})}
              onOpenEditor={(productId) => onSelectImageStudioProduct?.(productId)}
              onManualEdit={(productId) => onPosterStudioManualEdit?.(productId)}
              onRegenerate={(productId) => onPosterStudioRegenerate?.(productId)}
              onResize={(productId, target) => onPosterStudioResize?.(productId, target)}
              onExpand={onPosterStudioExpand}
              onRetry={(productId) => onPosterStudioRetry?.(productId)}
              onDropProduct={(productId, world) => onPosterStudioDrop?.(productId, world)}
              onRename={(productId, title) => onPosterStudioRename?.(productId, title)}
              onToast={toast}
              onBrushChange={onPosterStudioBrushChange}
              brushClearToken={posterBrushClearToken}
              onSyncCanva={onPosterStudioSyncCanva}
              onBeforeRemove={onPosterStudioBeforeRemove}
            />
          )
        ) : entryContext?.source === 'more' && (isVideoStudioTab(state.active) || !state.active) ? (
          renderDetail()
        ) : (flowEntry === 'posterPlanB' || entryContext?.source === 'poster-plan-b') &&
          state.active === 'poster-plan-b' ? (
          renderDetail()
        ) : posterPlanCMode && state.active === 'poster-plan-c' ? (
          renderDetail()
        ) : (flowEntry === 'conferencePoster' || entryContext?.source === 'poster') &&
        (
          state.active === 'meeting-template-brief' ||
          state.active === 'meeting-templates' ||
          state.active === 'meeting-sessions'
        ) ? (
          renderDetail()
        ) : (
          flowEntry === 'conferencePoster' ||
          flowEntry === 'posterPlanB' ||
          flowEntry === 'posterPlanCKv' ||
          entryContext?.source === 'poster' ||
          entryContext?.source === 'poster-plan-b' ||
          entryContext?.source === 'poster-plan-c'
        ) &&
          state.active === 'visual' &&
          previewedImageAssetKey === 'kv' ? (
          conferenceMeetingMode && (meetingMaterials?.kvCandidates.length || 0) > 0 ? (
            <PosterPlanBKvGallery
              state={meetingMaterials || emptyMeetingMaterials()}
              onActivate={(candidateId) => onActivateMeetingKv?.(candidateId)}
              onConfirm={(candidateId) => onConfirmMeetingKv?.(candidateId)}
              onContinue={() => onOpenMeetingTemplateBrief?.()}
              onConfirmAndContinue={(candidateId) =>
                onConfirmMeetingKvAndOpenTemplateBrief?.(candidateId)
              }
              combinedActionLabel="设为主KV并生成会议模板"
              emphasizeSelection
            />
          ) : posterPlanBMode && (posterPlanB?.kvCandidates.length || 0) > 0 ? (
            <PosterPlanBKvGallery
              state={posterPlanB || emptyPosterPlanB()}
              onActivate={(candidateId) => onActivatePosterPlanBKv?.(candidateId)}
              onConfirm={(candidateId) => onConfirmPosterPlanBKv?.(candidateId)}
              onContinue={() => onStartNewPosterPlanB?.()}
              continueLabel="新增海报"
              emphasizeSelection
            />
          ) : (
            <MeetingKvPanel
              imageUrl={previewFile?.contentUrl || MOCK_KV_VERSIONS.current.dataUrl}
              onDownload={() =>
                downloadDataUrl(previewFile?.contentUrl || MOCK_KV_VERSIONS.current.dataUrl, '主KV.svg')
              }
              onGenerateTemplates={() =>
                posterPlanBMode
                  ? onStartNewPosterPlanB?.()
                  : posterPlanCMode
                    ? onOpenPosterPlanCList?.()
                    : fillQuick('生成会议模板')
              }
              onEdit={
                conferenceMeetingMode
                  ? undefined
                  : () =>
                      onOpenImageEditor(
                        previewFile?.contentUrl || MOCK_KV_VERSIONS.current.dataUrl,
                        0
                      )
              }
              nextActionLabel={
                posterPlanBMode
                  ? '进入海报/图片列表'
                  : posterPlanCMode
                    ? '进入海报/图片列表'
                  : '生成会议模板'
              }
              showCaption={!posterPlanBMode}
            />
          )
        ) : previewFile && (!isGeneratedImagePreview || state.active === 'visual') ? (
          <div className="workspace-file-preview">
            {previewFile.contentType === 'image' && previewFile.contentUrl ? (
              <>
                <div
                  className={`workspace-surface-panel image-preview-stage ${
                    isLongImageProduct || isSelectableImageProduct ? 'is-long-image' : ''
                  }`}
                >
                  {isSelectableImageProduct && previewedImageItem ? (
                    <>
                      <div className="creator-ppt-toolbar long-image-toolbar">
                        <div className="creator-ppt-toolbar-page">
                          <strong>
                            {isLongImageProduct
                              ? '长图'
                              : previewedImageAssetKey === 'mobile'
                                ? '手机版海报'
                                : posterPlanBMode
                                  ? '系列海报'
                                  : posterPlanCMode
                                    ? 'Plan C 海报/图片'
                                : '会议海报'}
                          </strong>
                          <span>{previewedImageItem.title}</span>
                        </div>
                        <div className="creator-ppt-toolbar-tools" role="toolbar" aria-label="画布操作">
                          <ImagePreviewZoomControls
                            scale={selectableImageZoom.scale}
                            onZoomIn={selectableImageZoom.zoomIn}
                            onZoomOut={selectableImageZoom.zoomOut}
                            onReset={selectableImageZoom.reset}
                            canZoomIn={selectableImageZoom.canZoomIn}
                            canZoomOut={selectableImageZoom.canZoomOut}
                          />
                          {posterPlanCMode &&
                            currentPosterPlanCRequest &&
                            posterPlanC?.route === 'kv' &&
                            !viewingHistoricalImage && (
                              <>
                                <button
                                  data-action="quiet"
                                  type="button"
                                  className="creator-ppt-tool"
                                  onClick={() => onOpenPosterPlanCList?.()}
                                >
                                  返回海报/图片列表
                                </button>
                                <button
                                  data-action="secondary"
                                  type="button"
                                  className="creator-ppt-tool"
                                  onClick={() => onStartNewPosterPlanC?.()}
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  再生成一张
                                </button>
                              </>
                            )}
                          {!viewingHistoricalImage &&
                            ((posterPlanBMode && currentPosterPlanBRequest?.useCanva) ||
                              (posterPlanCMode && currentPosterPlanCRequest?.useCanva)) && (
                              <>
                                <button
                                  data-action="secondary"
                                  type="button"
                                  className="creator-ppt-tool is-canva"
                                  onClick={() => toast('已打开 Canva 编辑页（演示）')}
                                >
                                  去Canva编辑
                                </button>
                                <button
                                  data-action="secondary"
                                  type="button"
                                  className="creator-ppt-tool is-canva"
                                  onClick={() => toast('已同步 Canva 编辑结果（演示）')}
                                >
                                  同步Canva编辑结果
                                </button>
                              </>
                            )}
                          {!viewingHistoricalImage &&
                            !(posterPlanBMode && currentPosterPlanBRequest?.useCanva) && (
                            <button
                              data-action="secondary"
                              type="button"
                              className="creator-ppt-tool primary"
                              onClick={() =>
                                onOpenImageEditor(previewedImageItem.contentUrl || '', 0)
                              }
                            >
                              手动编辑
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="long-image-canvas">
                        <ImagePreviewZoomViewport
                          scale={selectableImageZoom.scale}
                          offset={selectableImageZoom.offset}
                          onOffsetChange={selectableImageZoom.setOffset}
                        >
                          <SelectableSvgPreview
                            key={`${imageVersionId}-${(previewedImageItem.contentUrl || '').length}`}
                            svgMarkup={parseSvgFromDataUrl(previewedImageItem.contentUrl || '')}
                            imageSrc={previewedImageItem.contentUrl || ''}
                            selectedId={
                              viewingHistoricalImage ||
                              (posterPlanBMode && currentPosterPlanBRequest?.useCanva)
                                ? null
                                : workspaceElementId
                            }
                            disabled={
                              viewingHistoricalImage ||
                              Boolean(posterPlanBMode && currentPosterPlanBRequest?.useCanva)
                            }
                            hideToolbar
                            onSelect={(selection) => onWorkspaceElementSelect(selection, 0)}
                          />
                        </ImagePreviewZoomViewport>
                      </div>
                    </>
                  ) : (
                    previewedImageItem && <DrawableImagePreview item={previewedImageItem} />
                  )}
                  {!posterPlanBMode && imageVersions.length > 1 && (
                    <VersionFisheyeTimeline
                      items={imageVersions.map((version) => ({
                        id: version.id,
                        label: version.label,
                        title: version.prompt,
                        kind: 'minor' as const,
                      }))}
                      activeId={imageVersionId}
                      onSelect={setImageVersionId}
                      ariaLabel="图片版本时间轴"
                    />
                  )}
                </div>
                <div className="image-preview-submit-actions">
                  {!posterPlanBMode && viewingHistoricalImage && (
                    <button
                      data-action="secondary"
                      type="button"
                      className="btn primary"
                      onClick={() => {
                        const task = imageModificationTasks.find((item) => item.id === imageVersionId);
                        if (!task?.imageSnapshot) {
                          toast('未找到可回溯的图片版本');
                          return;
                        }
                        onRestoreImageVersion(task);
                        setImageVersionId('current');
                      }}
                    >
                      回溯到该版本
                    </button>
                  )}
                  {isLongImageProduct && !reviewerMode && (
                    <button
                      data-action="secondary"
                      type="button"
                      className="btn soft"
                      disabled={isGenerating}
                      onClick={openSwitchLongImageTemplate}
                    >
                      切换图片模板
                    </button>
                  )}
                  {isPosterCanvas && !posterPlanBMode && !reviewerMode && onImportLocalPoster && (
                    <button
                      data-action="secondary"
                      type="button"
                      className="btn soft"
                      disabled={isGenerating}
                      onClick={onImportLocalPoster}
                    >
                      导入本地版本
                    </button>
                  )}
                  <div className="image-download-control">
                    <button
                      data-action="secondary"
                      type="button"
                      className="btn soft"
                      aria-expanded={imageDownloadOpen}
                      aria-haspopup="menu"
                      onClick={() => setImageDownloadOpen((open) => !open)}
                    >
                      {isLongImageProduct || isPosterCanvas || isKvCanvas ? '导出' : '下载图片'}
                      <ChevronDown className={`h-3.5 w-3.5 transition ${imageDownloadOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {imageDownloadOpen && (
                      <div className="image-download-menu" role="menu" aria-label={isLongImageProduct || isPosterCanvas ? '选择导出格式' : '选择下载格式'}>
                        {isLongImageProduct || isPosterCanvas ? (
                          <>
                            <button
                              type="button"
                              role="menuitem"
                              className="image-download-option"
                              onClick={() => {
                                setImageDownloadOpen(false);
                                const src = previewedImageItem?.contentUrl;
                                if (!src) {
                                  toast('暂无可导出的长图');
                                  return;
                                }
                                void exportLongImageAsPng(
                                  src,
                                  previewedImageItem?.title || (isPosterCanvas ? '会议海报' : '长图')
                                )
                                  .then(() => toast('已导出图片'))
                                  .catch(() => toast('导出图片失败'));
                              }}
                            >
                              <span>导出为图片</span>
                              <small>PNG，适合预览与分享</small>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="image-download-option"
                              onClick={() => {
                                setImageDownloadOpen(false);
                                const src = previewedImageItem?.contentUrl;
                                if (!src) {
                                  toast('暂无可导出的文件');
                                  return;
                                }
                                void exportLongImageAsPptx(
                                  src,
                                  previewedImageItem?.title || (isPosterCanvas ? '会议海报' : '长图')
                                )
                                  .then(() => toast('已导出 PPTX'))
                                  .catch(() => toast('导出 PPTX 失败'));
                              }}
                            >
                              <span>导出为 PPTX</span>
                              <small>可在 PowerPoint 中继续编辑</small>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="image-download-option"
                              onClick={() => {
                                setImageDownloadOpen(false);
                                const src = previewedImageItem?.contentUrl;
                                if (!src) {
                                  toast('暂无可导出的文件');
                                  return;
                                }
                                void exportImageAsPsd(
                                  src,
                                  previewedImageItem?.title || (isPosterCanvas ? '会议海报' : '长图')
                                )
                                  .then(() => toast('已导出 PSD'))
                                  .catch(() => toast('导出 PSD 失败'));
                              }}
                            >
                              <span>导出为 PSD</span>
                              <small>可在 Photoshop 中打开</small>
                            </button>
                          </>
                        ) : isKvCanvas ? (
                          <button
                            type="button"
                            role="menuitem"
                            className="image-download-option"
                            onClick={() => {
                              setImageDownloadOpen(false);
                              const src = previewedImageItem?.contentUrl;
                              if (!src) {
                                toast('暂无可导出的主KV');
                                return;
                              }
                              void exportLongImageAsPng(src, previewedImageItem?.title || '主KV')
                                .then(() => toast('已导出图片'))
                                .catch(() => toast('导出图片失败'));
                            }}
                          >
                            <span>导出为图片</span>
                            <small>PNG，适合预览与分享</small>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              role="menuitem"
                              className="image-download-option"
                              onClick={() => {
                                setImageDownloadOpen(false);
                                const src = previewedImageItem?.contentUrl;
                                if (!src) {
                                  toast('暂无可导出的图片');
                                  return;
                                }
                                void exportLongImageAsPng(src, previewedImageItem?.title || '图片')
                                  .then(() => toast('已导出图片'))
                                  .catch(() => toast('导出图片失败'));
                              }}
                            >
                              <span>JPG / PNG</span>
                              <small>适合预览与分享</small>
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="image-download-option"
                              onClick={() => {
                                setImageDownloadOpen(false);
                                const src = previewedImageItem?.contentUrl;
                                if (!src) {
                                  toast('暂无可导出的文件');
                                  return;
                                }
                                void exportImageAsPsd(src, previewedImageItem?.title || '图片')
                                  .then(() => toast('已导出 PSD'))
                                  .catch(() => toast('导出 PSD 失败'));
                              }}
                            >
                              <span>PSD 格式</span>
                              <small>适合分层继续修改</small>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  {!reviewerMode && !viewingHistoricalImage && (
                    <>
                      <NextStepButton
                        secondary={previewReviewInvited}
                        type="button"
                        disabled={teamModificationInProgress}
                        onClick={() => {
                          if (teamModificationInProgress) return;
                          if (posterPlanBMode && currentPosterPlanBRequest) {
                            onOpenPosterPlanBTeamReview?.(currentPosterPlanBRequest.id);
                            return;
                          }
                          if (posterPlanCMode && currentPosterPlanCRequest) {
                            onOpenPosterPlanCTeamReview?.(currentPosterPlanCRequest.id);
                            return;
                          }
                          onOpenTeamReview('visual');
                        }}
                      >
                        {teamModificationInProgress
                          ? '意见收集中...'
                          : currentPosterPlanBRequest?.teamReviewStatus === 'pending'
                            ? '已提交意见收集'
                            : currentPosterPlanCRequest?.teamReviewStatus === 'pending'
                              ? '已提交意见收集'
                            : '意见收集'}
                      </NextStepButton>
                      <NextStepButton
                        secondary={!previewReviewInvited}
                        type="button"
                        onClick={() => {
                          if (posterPlanBMode && currentPosterPlanBRequest) {
                            onSubmitPosterPlanBVeeva?.(currentPosterPlanBRequest.id);
                            return;
                          }
                          if (posterPlanCMode && currentPosterPlanCRequest) {
                            onSubmitPosterPlanCVeeva?.(currentPosterPlanCRequest.id);
                            return;
                          }
                          fillQuick('提交当前版本到Veeva Vault审批');
                        }}
                      >
                        {currentPosterPlanBRequest?.veevaStatus === 'submitted'
                          ? '已提交 Veeva'
                          : currentPosterPlanBRequest?.veevaStatus === 'prepared'
                            ? '继续 Veeva 审批'
                            : currentPosterPlanCRequest?.veevaStatus === 'submitted'
                              ? '已提交 Veeva'
                              : currentPosterPlanCRequest?.veevaStatus === 'prepared'
                                ? '继续 Veeva 审批'
                            : '提交 Veeva 审批'}
                      </NextStepButton>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="workspace-file-preview-head">
                  <div className="min-w-0">
                    <strong className="block truncate text-[13px] text-foreground">{previewFile.fileName || previewFile.title}</strong>
                    <span className="workspace-file-preview-meta">{previewFile.meta}</span>
                  </div>
                  <button data-action="quiet" type="button" className="btn soft" onClick={onCloseOpenedFile}>
                    关闭预览
                  </button>
                </div>
                <MaterialContentPreview item={previewFile} />
              </>
            )}
          </div>
        ) : (
          <>
            {renderDetail()}
          </>
        )}
        </Suspense>
        </div>
      </div>
      <LiteratureRecommendModal
        open={Boolean(literatureRecommendOpen)}
        searching={literatureSearching}
        results={literatureResults}
        addedIds={addedLiteratureIds}
        onAdd={onAddLiteratureToTask}
        onResearch={onResearchLiterature}
        onClose={() => onCloseLiteratureRecommend?.()}
      />
      <PptTemplatePickerModal
        open={pptSwitchTemplateOpen}
        templates={switchPptTemplates}
        selectedId={selectedPptTemplateId}
        title="切换 PPT 模板"
        confirmLabel="使用此模板重新生成"
        onClose={() => setPptSwitchTemplateOpen(false)}
        onConfirm={applySwitchPptTemplate}
      />
      <PptTemplatePickerModal
        open={longImageSwitchTemplateOpen}
        templates={switchLongImageTemplates}
        selectedId={selectedLongImageTemplateId}
        title="切换图片模板"
        confirmLabel="使用此模板重新生成"
        className="is-image-templates"
        onClose={() => setLongImageSwitchTemplateOpen(false)}
        onConfirm={applySwitchLongImageTemplate}
      />
    </aside>
  );
}
