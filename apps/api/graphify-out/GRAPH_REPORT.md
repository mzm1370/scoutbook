# Graph Report - api  (2026-12-09)

## Corpus Check
- 195 files · ~49,557 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: .example 1, (none) 1, .tsbuildinfo 1)

## Summary
- 1600 nodes · 3388 edges · 95 communities (78 shown, 17 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 123 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `15b5b0c4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- FeaturesService
- .create
- .replace
- UpsertFeatureTestHealthDto
- project-import.service.ts
- FeatureTestPlan
- FeatureUxDesign
- docs-sync.service.ts
- UpsertFeatureReleaseLogDto
- UpsertFeatureReviewChecklistDto
- UpsertFeatureTestingChecklistDto
- FeatureImplementationLog
- .create
- ApplyProjectImportDto
- features.module.ts
- app.module.ts
- package.json
- DocsSyncService
- .put
- @nestjs/swagger
- CheckPolicies
- .update
- UpsertFeatureRfcCheckDto
- compilerOptions
- .upsert
- dependencies
- .upsert
- @nestjs/common
- ApiResponse
- devDependencies
- User
- generate-docs.ts
- .login
- .update
- CurrentUser
- auth.controller.ts
- app.controller.ts
- FeatureRfcDocument
- .create
- AiSuggestFieldsDto
- scripts
- .apply
- .list
- FeatureRfcCheck
- .findById
- swagger.ts
- features.e2e-spec.ts
- RaciAssignment
- README.md
- ai.service.ts
- AiService
- xai-client.ts
- DecisionsNeededController
- CreateTestInventoryItemDto
- .constructor
- ai-feature.controller.ts
- UpdateTestInventoryItemDto
- jwt-auth.guard.ts
- roles.guard.ts
- CreateProjectDto
- UpsertDocsSyncConnectionDto
- CreateScoutingEntryDto
- TestInventoryItem
- oxlint.json
- tsconfig.build.json
- UpdateProjectDto
- github-app-auth.ts
- features.controller.ts
- scouting.controller.ts
- UpdateScoutingEntryDto
- TestInventoryService
- nest-cli.json
- AiApplyScoutingDto
- LoginDto
- .list
- RegisterDto
- UpsertAiConnectionDto
- CaslAbilityFactory
- ScoutingController
- TestInventoryController
- ProjectResponseDto
- ambiguity-tracking.controller.ts
- decisions-needed.controller.ts
- feature-release-log.controller.ts
- feature-review-checklist.controller.ts
- feature-test-health.controller.ts
- feature-test-plan.controller.ts
- feature-testing-checklist.controller.ts
- feature-ux-design.controller.ts
- feature-stage.ts
- LoginDto
- vite-tsconfig-paths
- ai-connection-response.dto.ts
- test-inventory-item-response.dto.ts
- after-compile.sh

## God Nodes (most connected - your core abstractions)
1. `@nestjs/common` - 96 edges
2. `@nestjs/swagger` - 80 edges
3. `FeaturesService` - 54 edges
4. `CurrentUser` - 50 edges
5. `DocsSyncService` - 40 edges
6. `typeorm` - 39 edges
7. `class-validator` - 33 edges
8. `CheckPolicies()` - 30 edges
9. `vitest` - 29 edges
10. `@nestjs/typeorm` - 26 edges

## Surprising Connections (you probably didn't know these)
- `AiService` --references--> `XaiChatClient`  [EXTRACTED]
  src/ai/ai.service.ts → src/ai/xai-client.ts
- `bootstrap()` --calls--> `setupSwagger()`  [EXTRACTED]
  src/main.ts → src/swagger.ts
- `FetchGithubApiClient` --implements--> `GithubApiClient`  [EXTRACTED]
  src/docs-sync/github/fetch-github-api.client.ts → src/docs-sync/github/github-api.client.ts
- `SeedScoutingChecklistResponseDto` --references--> `ScoutingEntryResponseDto`  [EXTRACTED]
  src/features/dto/seed-scouting-checklist-response.dto.ts → src/features/dto/scouting-entry-response.dto.ts
- `exportOpenApi()` --calls--> `buildOpenApiDocument()`  [EXTRACTED]
  src/openapi-export.ts → src/swagger.ts

## Import Cycles
- None detected.

## Communities (95 total, 17 thin omitted)

### Community 0 - "FeaturesService"
Cohesion: 0.06
Nodes (38): AdvanceFeatureStageDto, ApiProperty, IsIn, CreateFeatureDto, ApiProperty, IsIn, IsInt, IsString (+30 more)

### Community 1 - ".create"
Cohesion: 0.06
Nodes (41): CreateFeatureBugTriageDto, ApiProperty, ApiPropertyOptional, IsIn, IsOptional, IsString, MaxLength, MinLength (+33 more)

### Community 2 - ".replace"
Cohesion: 0.06
Nodes (36): RaciAssignmentInputDto, ReplaceFeatureRaciDto, ApiProperty, ApiPropertyOptional, ArrayMaxSize, ArrayMinSize, IsArray, IsIn (+28 more)

### Community 3 - "UpsertFeatureTestHealthDto"
Cohesion: 0.06
Nodes (35): Max, ApiProperty, ApiPropertyOptional, IsBoolean, IsIn, IsInt, IsOptional, IsString (+27 more)

### Community 4 - "project-import.service.ts"
Cohesion: 0.10
Nodes (21): FetchGithubApiClient, GhJson, Injectable, GithubApiClient, GithubCommitFile, GithubRepoRef, GithubSyncResult, normalizeGithubRepoUrl() (+13 more)

### Community 5 - "FeatureTestPlan"
Cohesion: 0.07
Nodes (31): ApiProperty, ApiPropertyOptional, IsBoolean, IsIn, IsOptional, IsString, MaxLength, UpsertFeatureTestPlanDto (+23 more)

### Community 6 - "FeatureUxDesign"
Cohesion: 0.07
Nodes (31): ApiProperty, ApiPropertyOptional, IsBoolean, IsIn, IsOptional, IsString, MaxLength, UpsertFeatureUxDesignDto (+23 more)

### Community 7 - "docs-sync.service.ts"
Cohesion: 0.07
Nodes (30): RFC-0042, RFC-0043, Inject, InjectRepository, RFC-0043, GITHUB_API_CLIENT, Feature, Column (+22 more)

### Community 8 - "UpsertFeatureReleaseLogDto"
Cohesion: 0.07
Nodes (31): ApiProperty, ApiPropertyOptional, IsBoolean, IsIn, IsOptional, IsString, MaxLength, UpsertFeatureReleaseLogDto (+23 more)

### Community 9 - "UpsertFeatureReviewChecklistDto"
Cohesion: 0.07
Nodes (31): ApiProperty, ApiPropertyOptional, IsBoolean, IsIn, IsOptional, IsString, MaxLength, UpsertFeatureReviewChecklistDto (+23 more)

### Community 10 - "UpsertFeatureTestingChecklistDto"
Cohesion: 0.07
Nodes (31): ApiProperty, ApiPropertyOptional, IsBoolean, IsIn, IsOptional, IsString, MaxLength, UpsertFeatureTestingChecklistDto (+23 more)

### Community 11 - "FeatureImplementationLog"
Cohesion: 0.07
Nodes (30): ApiProperty, ApiPropertyOptional, IsIn, IsOptional, IsString, MaxLength, UpsertFeatureImplementationLogDto, FeatureImplementationLog (+22 more)

### Community 12 - ".create"
Cohesion: 0.08
Nodes (28): CreateFeatureRelationDto, ApiProperty, ApiPropertyOptional, IsIn, IsInt, IsOptional, Min, Type (+20 more)

### Community 13 - "ApplyProjectImportDto"
Cohesion: 0.07
Nodes (33): AnalyzeProjectImportDto, ApiProperty, IsString, MaxLength, MinLength, ApplyProjectImportDto, ProjectImportSuggestionDto, ApiProperty (+25 more)

### Community 14 - "features.module.ts"
Cohesion: 0.21
Nodes (7): RFC-0023, @nestjs/typeorm, typeorm, STAGE_ENUM, FeatureRaciAclService, Injectable, TRACK_EDITABLE_STAGES

### Community 15 - "app.module.ts"
Cohesion: 0.10
Nodes (19): @nestjs/config, AiModule, Module, { ObserveModule, ObserveInstrument }, AuthModule, Module, RequestContextMiddleware, RequestWithId (+11 more)

### Community 16 - "package.json"
Cohesion: 0.06
Nodes (31): author, description, license, name, private, type, version, @casl/ability (+23 more)

### Community 17 - "DocsSyncService"
Cohesion: 0.15
Nodes (8): DocsSyncService, Injectable, Project, Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn

### Community 18 - ".put"
Cohesion: 0.09
Nodes (24): ApiProperty, ApiPropertyOptional, IsIn, IsOptional, IsString, MaxLength, UpsertFeatureRfcDocumentDto, FeatureRfcDocumentController (+16 more)

### Community 19 - "@nestjs/swagger"
Cohesion: 0.14
Nodes (3): class-transformer, class-validator, @nestjs/swagger

### Community 20 - "CheckPolicies"
Cohesion: 0.18
Nodes (16): CHECK_POLICIES_KEY, CheckPolicies(), PolicyHandler, PoliciesGuard, Injectable, ApiFailureEnvelopeDto, ErrorResponseDto, ApiProperty (+8 more)

### Community 21 - ".update"
Cohesion: 0.17
Nodes (19): ProjectsController, ApiBadRequestResponse, ApiBearerAuth, ApiCreatedResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation (+11 more)

### Community 22 - "UpsertFeatureRfcCheckDto"
Cohesion: 0.09
Nodes (22): ApiProperty, ApiPropertyOptional, IsBoolean, IsIn, IsOptional, IsString, MaxLength, UpsertFeatureRfcCheckDto (+14 more)

### Community 23 - "compilerOptions"
Cohesion: 0.08
Nodes (23): compilerOptions, allowSyntheticDefaultImports, baseUrl, declaration, emitDecoratorMetadata, esModuleInterop, experimentalDecorators, ignoreDeprecations (+15 more)

### Community 24 - ".upsert"
Cohesion: 0.14
Nodes (16): AiController, ApiBadRequestResponse, ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse (+8 more)

### Community 25 - "dependencies"
Cohesion: 0.09
Nodes (22): dependencies, bcrypt, @casl/ability, class-transformer, class-validator, mysql2, @nestjs/common, @nestjs/config (+14 more)

### Community 26 - ".upsert"
Cohesion: 0.16
Nodes (17): DocsSyncController, ApiBadRequestResponse, ApiBearerAuth, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags (+9 more)

### Community 28 - "ApiResponse"
Cohesion: 0.15
Nodes (7): Catch, rxjs, AllExceptionsFilter, ApiResponse, RequestWithId, ResponseTransformInterceptor, Injectable

### Community 29 - "devDependencies"
Cohesion: 0.10
Nodes (20): devDependencies, @nestjs/cli, @nestjs/mau, @nestjs/schematics, @nestjs/testing, oxlint, prettier, source-map-support (+12 more)

### Community 30 - "User"
Cohesion: 0.16
Nodes (10): AuthService, Injectable, Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, User, Injectable (+2 more)

### Community 31 - "generate-docs.ts"
Cohesion: 0.18
Nodes (17): escapeMdCell(), FeatureBundle, featureSlug(), GeneratedFile, generateDocsMarkdown(), OverviewInput, RaciRow, RelationEdge (+9 more)

### Community 32 - ".login"
Cohesion: 0.16
Nodes (14): ApiConflictResponse, AuthController, ApiBadRequestResponse, ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags (+6 more)

### Community 33 - ".update"
Cohesion: 0.21
Nodes (13): ApiNoContentResponse, ApiCreatedResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiOperation, ApiUnauthorizedResponse, Body, Delete (+5 more)

### Community 34 - "CurrentUser"
Cohesion: 0.16
Nodes (9): CurrentUser, FeatureBugTriageResponseDto, ApiProperty, FeatureImplementationLogResponseDto, ApiProperty, FeatureRfcCheckResponseDto, ApiProperty, FeatureRfcDocumentResponseDto (+1 more)

### Community 35 - "auth.controller.ts"
Cohesion: 0.19
Nodes (11): bcrypt, @nestjs/jwt, AuthUserDto, HealthResponseDto, LoginResponseDto, ApiProperty, RegisterDto, ApiProperty (+3 more)

### Community 36 - "app.controller.ts"
Cohesion: 0.22
Nodes (9): AppController, ApiOkResponse, ApiOperation, ApiTags, Controller, Get, AppService, Injectable (+1 more)

### Community 37 - "FeatureRfcDocument"
Cohesion: 0.12
Nodes (14): FeatureRfcDocument, Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn, FeatureStageHistory (+6 more)

### Community 38 - ".create"
Cohesion: 0.25
Nodes (12): ApiBadRequestResponse, ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiUnauthorizedResponse, Body, Get (+4 more)

### Community 39 - "AiSuggestFieldsDto"
Cohesion: 0.14
Nodes (15): IsObject, AiSuggestFieldsDto, AiSuggestFieldsResultDto, AiSuggestReferenceDto, ApiProperty, ApiPropertyOptional, ArrayMaxSize, IsArray (+7 more)

### Community 40 - "scripts"
Cohesion: 0.13
Nodes (15): scripts, build, deploy, format, lint, openapi:export, start, start:debug (+7 more)

### Community 41 - ".apply"
Cohesion: 0.20
Nodes (12): AiFeatureController, ApiBadRequestResponse, ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse (+4 more)

### Community 42 - ".list"
Cohesion: 0.14
Nodes (12): AmbiguityTrackingController, parseStatusQuery(), ApiBadRequestResponse, ApiBearerAuth, ApiOkResponse, ApiOperation, ApiQuery, ApiTags (+4 more)

### Community 43 - "FeatureRfcCheck"
Cohesion: 0.18
Nodes (10): FeatureRfcCheck, Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn, FeatureRfcCheckService (+2 more)

### Community 45 - "swagger.ts"
Cohesion: 0.32
Nodes (9): @nestjs/core, yaml, bootstrap(), exportOpenApi(), buildOpenApiDocument(), __dirname, OPENAPI_YAML_PATHS, setupSwagger() (+1 more)

### Community 46 - "features.e2e-spec.ts"
Cohesion: 0.23
Nodes (4): @nestjs/testing, supertest, AppModule, Module

### Community 47 - "RaciAssignment"
Cohesion: 0.17
Nodes (10): RaciAssignment, Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique, UpdateDateColumn (+2 more)

### Community 48 - "README.md"
Cohesion: 0.18
Nodes (10): Compile and run the project, Deployment, Description, License, Observability, Project setup, Resources, Run tests (+2 more)

### Community 49 - "ai.service.ts"
Cohesion: 0.42
Nodes (7): SECTION_KEYS, RFC-0044, XaiChatClient, decryptToken(), encryptToken(), parseEncryptionKey(), tokenLastFour()

### Community 50 - "AiService"
Cohesion: 0.36
Nodes (3): AiService, sanitizeApiKey(), Injectable

### Community 51 - "xai-client.ts"
Cohesion: 0.31
Nodes (6): extractJson(), fetchXaiChatClient, parseFieldSuggestions(), parseScoutingSuggestions(), RFC-0044, XAI_CHAT_CLIENT

### Community 52 - "DecisionsNeededController"
Cohesion: 0.20
Nodes (8): DecisionsNeededController, ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse, Controller, Get

### Community 53 - "CreateTestInventoryItemDto"
Cohesion: 0.20
Nodes (10): CreateTestInventoryItemDto, ApiProperty, ApiPropertyOptional, IsIn, IsInt, IsOptional, IsString, MaxLength (+2 more)

### Community 54 - ".constructor"
Cohesion: 0.22
Nodes (8): Optional, Inject, InjectRepository, AiConnection, Column, Entity, PrimaryGeneratedColumn, UpdateDateColumn

### Community 55 - "ai-feature.controller.ts"
Cohesion: 0.33
Nodes (7): AiApplyScoutingResultDto, AiScoutingSuggestionDto, AiSuggestScoutingResultDto, ApiProperty, IsString, MaxLength, MinLength

### Community 56 - "UpdateTestInventoryItemDto"
Cohesion: 0.22
Nodes (9): ApiPropertyOptional, IsIn, IsInt, IsOptional, IsString, MaxLength, Min, MinLength (+1 more)

### Community 57 - "jwt-auth.guard.ts"
Cohesion: 0.29
Nodes (4): IS_PUBLIC_KEY, JwtAuthGuard, JwtPayload, Injectable

### Community 58 - "roles.guard.ts"
Cohesion: 0.29
Nodes (3): ROLES_KEY, RolesGuard, Injectable

### Community 59 - "CreateProjectDto"
Cohesion: 0.25
Nodes (8): CreateProjectDto, ApiProperty, ApiPropertyOptional, IsIn, IsOptional, IsString, MaxLength, MinLength

### Community 60 - "UpsertDocsSyncConnectionDto"
Cohesion: 0.25
Nodes (8): ApiProperty, ApiPropertyOptional, IsIn, IsOptional, IsString, MaxLength, MinLength, UpsertDocsSyncConnectionDto

### Community 61 - "CreateScoutingEntryDto"
Cohesion: 0.25
Nodes (8): CreateScoutingEntryDto, ApiProperty, ApiPropertyOptional, IsIn, IsOptional, IsString, MaxLength, MinLength

### Community 62 - "TestInventoryItem"
Cohesion: 0.25
Nodes (7): TestInventoryItem, Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn, InjectRepository

### Community 63 - "oxlint.json"
Cohesion: 0.29
Nodes (6): env, node, rules, @typescript-eslint/no-explicit-any, @typescript-eslint/no-floating-promises, $schema

### Community 64 - "tsconfig.build.json"
Cohesion: 0.29
Nodes (6): ./tsconfig.json, compilerOptions, rootDir, exclude, extends, include

### Community 65 - "UpdateProjectDto"
Cohesion: 0.29
Nodes (7): ApiPropertyOptional, IsIn, IsOptional, IsString, MaxLength, MinLength, UpdateProjectDto

### Community 66 - "github-app-auth.ts"
Cohesion: 0.52
Nodes (5): base64url(), createGithubAppJwt(), fetchInstallationAccessToken(), InstallationTokenResponse, normalizePem()

### Community 67 - "features.controller.ts"
Cohesion: 0.38
Nodes (4): FeatureResponseDto, ApiProperty, FeatureStageHistoryResponseDto, ApiProperty

### Community 68 - "scouting.controller.ts"
Cohesion: 0.52
Nodes (4): ScoutingEntryResponseDto, ApiProperty, SeedScoutingChecklistResponseDto, ApiProperty

### Community 69 - "UpdateScoutingEntryDto"
Cohesion: 0.29
Nodes (7): ApiPropertyOptional, IsIn, IsOptional, IsString, MaxLength, MinLength, UpdateScoutingEntryDto

### Community 71 - "nest-cli.json"
Cohesion: 0.33
Nodes (5): collection, compilerOptions, deleteOutDir, $schema, sourceRoot

### Community 72 - "AiApplyScoutingDto"
Cohesion: 0.33
Nodes (6): AiApplyScoutingDto, ArrayMaxSize, ArrayMinSize, IsArray, Type, ValidateNested

### Community 73 - "LoginDto"
Cohesion: 0.33
Nodes (6): LoginDto, ApiProperty, IsEmail, IsNotEmpty, IsString, MinLength

### Community 74 - ".list"
Cohesion: 0.33
Nodes (5): ApiBadRequestResponse, ApiOkResponse, ApiQuery, Get, Query

### Community 75 - "RegisterDto"
Cohesion: 0.33
Nodes (5): RegisterDto, IsEmail, IsIn, IsNotEmpty, MinLength

### Community 76 - "UpsertAiConnectionDto"
Cohesion: 0.40
Nodes (5): ApiProperty, IsString, MaxLength, MinLength, UpsertAiConnectionDto

### Community 78 - "ScoutingController"
Cohesion: 0.40
Nodes (4): ScoutingController, ApiBearerAuth, ApiTags, Controller

### Community 79 - "TestInventoryController"
Cohesion: 0.40
Nodes (4): TestInventoryController, ApiBearerAuth, ApiTags, Controller

### Community 80 - "ProjectResponseDto"
Cohesion: 0.50
Nodes (3): ProjectResponseDto, ApiProperty, ApiPropertyOptional

### Community 90 - "LoginDto"
Cohesion: 0.50
Nodes (3): LoginDto, IsEmail, IsNotEmpty

## Knowledge Gaps
- **155 isolated node(s):** `$schema`, `collection`, `sourceRoot`, `deleteOutDir`, `$schema` (+150 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 751 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@nestjs/common` connect `@nestjs/common` to `project-import.service.ts`, `docs-sync.service.ts`, `features.module.ts`, `app.module.ts`, `package.json`, `CheckPolicies`, `ApiResponse`, `CurrentUser`, `auth.controller.ts`, `app.controller.ts`, `swagger.ts`, `features.e2e-spec.ts`, `ai.service.ts`, `xai-client.ts`, `ai-feature.controller.ts`, `jwt-auth.guard.ts`, `roles.guard.ts`, `features.controller.ts`, `scouting.controller.ts`, `ambiguity-tracking.controller.ts`, `decisions-needed.controller.ts`, `feature-release-log.controller.ts`, `feature-review-checklist.controller.ts`, `feature-test-health.controller.ts`, `feature-test-plan.controller.ts`, `feature-testing-checklist.controller.ts`, `feature-ux-design.controller.ts`?**
  _High betweenness centrality (0.197) - this node is a cross-community bridge._
- **Why does `CurrentUser` connect `CurrentUser` to `FeaturesService`, `.create`, `UpsertFeatureTestHealthDto`, `FeatureTestPlan`, `FeatureUxDesign`, `UpsertFeatureReleaseLogDto`, `UpsertFeatureReviewChecklistDto`, `UpsertFeatureTestingChecklistDto`, `FeatureImplementationLog`, `.create`, `ApplyProjectImportDto`, `.put`, `CheckPolicies`, `.update`, `UpsertFeatureRfcCheckDto`, `.upsert`, `.upsert`, `.login`, `.update`, `auth.controller.ts`, `.create`, `.apply`, `ai-feature.controller.ts`, `features.controller.ts`, `scouting.controller.ts`, `feature-release-log.controller.ts`, `feature-review-checklist.controller.ts`, `feature-test-health.controller.ts`, `feature-test-plan.controller.ts`, `feature-testing-checklist.controller.ts`, `feature-ux-design.controller.ts`?**
  _High betweenness centrality (0.182) - this node is a cross-community bridge._
- **Why does `@nestjs/swagger` connect `@nestjs/swagger` to `package.json`, `CheckPolicies`, `CurrentUser`, `auth.controller.ts`, `app.controller.ts`, `swagger.ts`, `ai-feature.controller.ts`, `features.controller.ts`, `scouting.controller.ts`, `ProjectResponseDto`, `ambiguity-tracking.controller.ts`, `decisions-needed.controller.ts`, `feature-release-log.controller.ts`, `feature-review-checklist.controller.ts`, `feature-test-health.controller.ts`, `feature-test-plan.controller.ts`, `feature-testing-checklist.controller.ts`, `feature-ux-design.controller.ts`, `ai-connection-response.dto.ts`, `test-inventory-item-response.dto.ts`?**
  _High betweenness centrality (0.083) - this node is a cross-community bridge._
- **What connects `$schema`, `collection`, `sourceRoot` to the rest of the system?**
  _155 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `FeaturesService` be split into smaller, more focused modules?**
  _Cohesion score 0.06101190476190476 - nodes in this community are weakly interconnected._
- **Should `.create` be split into smaller, more focused modules?**
  _Cohesion score 0.0563265306122449 - nodes in this community are weakly interconnected._
- **Should `.replace` be split into smaller, more focused modules?**
  _Cohesion score 0.06280193236714976 - nodes in this community are weakly interconnected._