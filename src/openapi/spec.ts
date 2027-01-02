/** OpenAPI 3.1 specification for the SwapHaven API. */
export const openApiSpec = {
  openapi: "3.1.0",
  info: {
    title: "SwapHaven API",
    version: "1.0.0",
    description: "Peer-to-peer item trading platform — Express 5 · PostgreSQL · Drizzle ORM",
    contact: { email: "api@swaphaven.io" },
  },
  // servers injected at runtime — see getOpenApiSpec() in serverUrl.ts
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      BrowseCard: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          title: { type: "string" },
          image_url: { type: "string", nullable: true },
          condition: { type: "string" },
          category: { type: "string" },
          category_slug: { type: "string", nullable: true },
          estimated_value_cents: { type: "integer" },
          is_giveaway: { type: "boolean" },
          distance_miles: { type: "number", nullable: true },
          interested_count: { type: "integer" },
          is_saved: { type: "boolean" },
          reason: { type: "string", nullable: true },
          reason_kind: { type: "string", nullable: true, enum: ["want", "taste", "match", "popular", "seller_want", null] },
        },
      },
      BrowsePage: {
        type: "object",
        properties: {
          items: { type: "array", items: { $ref: "#/components/schemas/BrowseCard" } },
          next_cursor: { type: "string", nullable: true },
        },
      },
      BrowseHome: {
        type: "object",
        properties: {
          quota: {
            type: "object",
            nullable: true,
            properties: {
              streak_days: { type: "integer" },
              swipes_remaining: { type: "integer", nullable: true, description: "null when unlimited" },
              bonus_swipes: { type: "integer" },
              superlikes_remaining: { type: "integer" },
            },
          },
          recommended: { type: "array", items: { $ref: "#/components/schemas/BrowseCard" } },
          feed: { $ref: "#/components/schemas/BrowsePage" },
          trending: { type: "array", items: { $ref: "#/components/schemas/BrowseCard" } },
        },
      },
      Error: {
        type: "object",
        required: ["error"],
        properties: {
          error:   { type: "string" },
          message: { type: "string" },
        },
      },
      PaginatedResponse: {
        type: "object",
        properties: {
          items:      { type: "array", items: {} },
          nextCursor: { type: "string", nullable: true },
        },
      },
      User: {
        type: "object",
        properties: {
          id:    { type: "string", format: "uuid" },
          email: { type: "string", description: "Masked address (e.g. p***m@gmail.com). Never the full email." },
          name:  { type: "string" },
        },
      },
      UserProfile: {
        type: "object",
        description: "Full profile (own user, GET /api/users/me).",
        properties: {
          id:                 { type: "string", format: "uuid" },
          displayName:        { type: "string" },
          bio:                { type: "string", nullable: true },
          avatarUrl:          { type: "string", nullable: true },
          locationCity:       { type: "string", nullable: true },
          locationCountry:    { type: "string", description: "ISO-3166-1 alpha-2 country code (e.g. SG, NZ)." },
          tradeScore:         { type: "integer" },
          totalTrades:        { type: "integer" },
          ratingSum:          { type: "integer" },
          ratingCount:        { type: "integer" },
          isVerified:         { type: "boolean" },
          isPhoneVerified:    { type: "boolean" },
          completionRate:     { type: "integer", minimum: 0, maximum: 100, nullable: true, description: "Percent of terminal trades completed. Null when none yet." },
          avgResponseMinutes: { type: "integer", nullable: true, description: "Rolling average reply time in minutes. Null until the user has replied." },
          interestCategoryIds: {
            type: "array",
            items: { type: "string" },
            description: "Onboarding interest slugs for personalized ranking.",
          },
          followListingAlerts: {
            type: "boolean",
            description: "When false, the user does not receive alerts about people they follow. Follows and ranking boosts stay.",
          },
          createdAt:          { type: "string", format: "date-time" },
          updatedAt:          { type: "string", format: "date-time" },
        },
      },
      PublicUserProfile: {
        type: "object",
        description: "Public profile (GET /api/users/:userId). Private lat/lng stripped; computed rating and hasLocation added.",
        properties: {
          id:                 { type: "string", format: "uuid" },
          displayName:        { type: "string" },
          bio:                { type: "string", nullable: true },
          avatarUrl:          { type: "string", nullable: true },
          locationCity:       { type: "string", nullable: true },
          hasLocation:        { type: "boolean", description: "True when lat/lng are on file; exact coords are private." },
          totalTrades:        { type: "integer" },
          rating:             { type: "number", nullable: true, description: "Computed from ratingSum / ratingCount, rounded to 1 decimal. Null when no reviews yet." },
          ratingCount:        { type: "integer", description: "Number of revealed reviews received (matches aggregate on profile)." },
          isVerified:         { type: "boolean" },
          isPhoneVerified:    { type: "boolean", description: "Reserved; not populated yet (defaults to false)." },
          completionRate:     { type: "integer", minimum: 0, maximum: 100, nullable: true, description: "Percent of terminal trades that completed (completed / (completed + cancelled + disputed)). Null when none yet." },
          avgResponseMinutes: { type: "integer", nullable: true, description: "Rolling average reply time in minutes (from chat replies). Null until the user has replied at least once." },
          createdAt:          { type: "string", format: "date-time" },
          followerCount:      { type: "integer", description: "Number of users following this profile." },
          followingCount:     { type: "integer", description: "Number of users this profile follows." },
          isFollowing:        { type: "boolean", description: "True when the authenticated viewer follows this user. False for guests and when viewing own profile." },
        },
      },
      UpdateProfileRequest: {
        type: "object",
        description: "Fields a user may change on their own profile. Stats and trust signals are server-managed and cannot be set here.",
        properties: {
          displayName:  { type: "string", minLength: 1, maxLength: 80 },
          bio:          { type: "string", maxLength: 500 },
          avatarUrl:    { type: "string", maxLength: 2048 },
          locationCity: { type: "string", maxLength: 100 },
          locationCountry: {
            type: "string",
            maxLength: 2,
            description: "ISO-3166-1 alpha-2 country code (e.g. SG, NZ). Empty string clears.",
          },
          locationLat:  { type: "number", minimum: -90, maximum: 90 },
          locationLng:  { type: "number", minimum: -180, maximum: 180 },
          interestCategoryIds: {
            type: "array",
            maxItems: 50,
            items: { type: "string" },
            description: "Onboarding interest slugs (e.g. electronics) used for cold-start recommendations.",
          },
          followListingAlerts: {
            type: "boolean",
            description: "Master switch for alerts about people you follow.",
          },
        },
      },
      GeoMeResponse: {
        type: "object",
        description: "Approximate geo from CDN country headers, else Singapore — used when the client denies GPS.",
        properties: {
          country: { type: "string", description: "ISO-3166-1 alpha-2" },
          city:    { type: "string" },
          lat:     { type: "number" },
          lng:     { type: "number" },
          source:  { type: "string", enum: ["header", "fallback"] },
        },
        required: ["country", "city", "lat", "lng", "source"],
      },
      SellerSnapshot: {
        type: "object",
        description: "Seller mini-card embedded in GET /api/listings/:id to avoid a second round-trip.",
        properties: {
          id:                 { type: "string", format: "uuid" },
          display_name:       { type: "string" },
          avatar_url:         { type: "string", nullable: true },
          is_verified:        { type: "boolean" },
          is_phone_verified:  { type: "boolean", description: "Reserved; not populated yet (defaults to false)." },
          total_trades:       { type: "integer" },
          rating:             { type: "number", nullable: true },
          location_city:      { type: "string", nullable: true },
          completion_rate:    { type: "integer", nullable: true, description: "Percent of terminal trades completed. Null when none yet." },
          avg_response_minutes: { type: "integer", nullable: true, description: "Average reply time in minutes. Null until the seller has replied." },
          member_since:       { type: "string", format: "date-time" },
        },
      },
      Category: {
        type: "object",
        properties: {
          id:       { type: "string", format: "uuid" },
          name:     { type: "string" },
          slug:     { type: "string" },
          icon:     { type: "string", nullable: true },
          parentId: { type: "string", format: "uuid", nullable: true },
        },
      },
      Listing: {
        type: "object",
        description: "Legacy camelCase listing shape used by negotiation payloads.",
        properties: {
          id:                  { type: "string", format: "uuid" },
          userId:              { type: "string", format: "uuid" },
          categoryId:          { type: "string", format: "uuid", nullable: true },
          title:               { type: "string" },
          description:         { type: "string", nullable: true },
          condition:           { type: "string", enum: ["new","like_new","great","good","fair"] },
          estimatedValueCents: { type: "integer", description: "Canonical listing value in integer cents." },
          isGiveaway:          { type: "boolean", description: "True when the listing is a free giveaway (no swap expected)." },
          isSwipeOnly:         { type: "boolean" },
          status:              { type: "string", enum: ["active","traded","paused","deleted"] },
          soldMethod:          { type: "string", enum: ["traded_on_barter","sold_for_cash","given_away"], nullable: true, description: "How the item left the seller. Set by POST /sold; null while the listing is active." },
          tradedWithUserId:    { type: "string", format: "uuid", nullable: true, description: "UUID of the SwapHaven user the seller traded with (traded_on_barter only)." },
          locationCity:        { type: "string", nullable: true },
          viewCount:           { type: "integer", description: "Approximate page-view count. Incremented by POST /api/listings/:id/view." },
          rightSwipeCount:     { type: "integer", description: "Denormalized right-swipe count. Incremented atomically on each new right swipe." },
          ownerName:           { type: "string", description: "Seller display name. Present on swipe-deck listing payloads." },
          createdAt:           { type: "string", format: "date-time" },
          updatedAt:           { type: "string", format: "date-time" },
          images:              { type: "array", items: { $ref: "#/components/schemas/ListingImage" } },
        },
      },
      BarterListing: {
        type: "object",
        description: "barter-stack wire shape (snake_case) from serializeListingBarter. Returned in listings[] arrays and single-item detail responses.",
        properties: {
          id:                  { type: "string", format: "uuid" },
          user_id:             { type: "string", format: "uuid" },
          title:               { type: "string" },
          description:         { type: "string" },
          category:            { type: "string", nullable: true },
          condition:           { type: "string", enum: ["new","like_new","great","good","fair"] },
          estimated_value: {
            type: "integer",
            description:
              "Whole-dollar denormalization for older clients — not precise. Prefer estimatedValueCents.",
          },
          estimated_value_cents: { type: "integer" },
          estimatedValueCents: {
            type: "integer",
            description: "Canonical listing value in integer cents.",
          },
          image_objects: {
            type: "array",
            description: "Photo objects with ids (detail responses); `images` stays string URLs for older clients.",
            items: {
              type: "object",
              properties: {
                id: { type: "string", format: "uuid" },
                url: { type: "string" },
                position: { type: "integer" },
              },
            },
          },
          accept_cash_top_ups: { type: "boolean" },
          is_giveaway: {
            type: "boolean",
            description: "True when the listing is a free giveaway (no swap expected).",
          },
          wanted_category_ids: { type: "array", items: { type: "string" } },
          wanted_categories:   { type: "array", items: { type: "string" } },
          images:              { type: "array", items: { type: "string", format: "uri" } },
          details: {
            type: "object",
            properties: {
              ageRange: { type: "string" },
              brand:    { type: "string" },
            },
          },
          location: {
            type: "object",
            description:
              "Coarse public location only. Precise address, postal code, latitude, and longitude stay server-side for distance calculations.",
            properties: {
              city:    { type: "string" },
              state:   { type: "string" },
              country: { type: "string" },
            },
          },
          status:            { type: "string", enum: ["active","traded","paused","deleted"] },
          created_at:        { type: "string", format: "date-time" },
          owner_name:        { type: "string" },
          right_swipe_count: { type: "integer", description: "Denormalized right-swipe count." },
          view_count:        { type: "integer", description: "Approximate page-view count." },
          is_saved:          { type: "boolean", description: "True when the authenticated caller has saved this listing. False when unauthenticated or not saved." },
          seller:            { allOf: [{ $ref: "#/components/schemas/SellerSnapshot" }], nullable: true, description: "Embedded seller card. Present on GET /api/listings/:id; null on feed/closet responses." },
        },
      },
      SearchListingsResponse: {
        type: "object",
        properties: {
          listings: {
            type: "array",
            items: {
              allOf: [
                { $ref: "#/components/schemas/BarterListing" },
                {
                  type: "object",
                  properties: {
                    distance_miles: { type: "number", nullable: true },
                  },
                },
              ],
            },
          },
          total: { type: "integer" },
          nextOffset: { type: "integer", nullable: true },
        },
      },
      TrendingSearchListingsResponse: {
        type: "object",
        description: "Trending active listings for the search idle screen (not search keywords).",
        properties: {
          listings: {
            type: "array",
            items: {
              allOf: [
                { $ref: "#/components/schemas/BarterListing" },
                {
                  type: "object",
                  properties: {
                    distance_miles: { type: "number", nullable: true },
                  },
                },
              ],
            },
          },
          total: { type: "integer" },
        },
      },
      ListingFeedResponse: {
        type: "object",
        properties: {
          listings:   { type: "array", items: { $ref: "#/components/schemas/BarterListing" } },
          nextCursor: { type: "string", nullable: true },
        },
      },
      SwipeDeckCard: {
        type: "object",
        properties: {
          listing:        { $ref: "#/components/schemas/Listing" },
          matchReason:    { type: "string", nullable: true },
          mutualFitScore: { type: "number" },
          hotCount:       { type: "integer", description: "Number of right swipes on this listing (mirrors listing.rightSwipeCount)." },
          is_saved:       { type: "boolean", description: "True when the caller has saved this listing for later." },
        },
      },
      SwipeDeckResponse: {
        type: "object",
        properties: {
          cards:                { type: "array", items: { $ref: "#/components/schemas/SwipeDeckCard" } },
          remainingSwipesToday: { type: "integer" },
          bonusSwipesAvailable: { type: "integer" },
          refreshesAt:          { type: "string", format: "date-time" },
        },
      },
      SavedListItem: {
        type: "object",
        properties: {
          saved_id: { type: "string", format: "uuid" },
          saved_at: { type: "string", format: "date-time" },
          listing:  { $ref: "#/components/schemas/BarterListing" },
        },
      },
      SavedListResponse: {
        type: "object",
        properties: {
          items:      { type: "array", items: { $ref: "#/components/schemas/SavedListItem" } },
          nextCursor: { type: "string", nullable: true },
        },
      },
      ListingImage: {
        type: "object",
        properties: {
          id:        { type: "string", format: "uuid" },
          listingId: { type: "string", format: "uuid" },
          url:       { type: "string", format: "uri" },
          position:  { type: "integer" },
        },
      },
      Offer: {
        type: "object",
        properties: {
          id:             { type: "string", format: "uuid" },
          listingId:      { type: "string", format: "uuid" },
          buyerId:        { type: "string", format: "uuid" },
          sellerId:       { type: "string", format: "uuid" },
          status:         { type: "string", enum: ["pending","accepted","denied","countered","expired","withdrawn"] },
          buyerNote:      { type: "string", nullable: true },
          cashTopUpCents: { type: "integer" },
          createdAt:      { type: "string", format: "date-time" },
        },
      },
      ListingSummary: {
        type: "object",
        description: "Compact listing nested in offer / round payloads.",
        properties: {
          id:                  { type: "string", format: "uuid" },
          title:               { type: "string" },
          estimatedValueCents: { type: "integer" },
          status:              { type: "string", enum: ["active","traded","paused","deleted"], description: "Lifecycle status — mobile strikes traded/deleted items in Trade Offer and Counter." },
          images:              { type: "array", items: { type: "object", properties: { url: { type: "string" } } } },
        },
      },
      OfferListItem: {
        type: "object",
        description: "Enriched offer row for the mobile inbox (Offers tab).",
        properties: {
          id:             { type: "string", format: "uuid" },
          status:         { type: "string", enum: ["pending","accepted","denied","countered","expired","withdrawn"] },
          buyerId:        { type: "string", format: "uuid" },
          sellerId:       { type: "string", format: "uuid" },
          listingId:      { type: "string", format: "uuid" },
          cashTopUpCents: { type: "integer" },
          createdAt:      { type: "string", format: "date-time" },
          listing:        { oneOf: [{ $ref: "#/components/schemas/ListingSummary" }, { type: "null" }] },
          buyer:          { type: "object", nullable: true },
          seller:         { type: "object", nullable: true },
          offeredItems:   { type: "array", items: { type: "object" } },
        },
      },
      CounterOffer: {
        type: "object",
        properties: {
          id:                 { type: "string", format: "uuid" },
          offerId:            { type: "string", format: "uuid" },
          sellerId:           { type: "string", format: "uuid" },
          status:             { type: "string", enum: ["pending","accepted","denied","expired"] },
          sellerNote:         { type: "string", nullable: true },
          cashRequestedCents: { type: "integer" },
          createdAt:          { type: "string", format: "date-time" },
        },
      },
      Trade: {
        type: "object",
        properties: {
          id:                { type: "string", format: "uuid" },
          offerId:           { type: "string", format: "uuid" },
          status:            { type: "string", enum: ["pending_meetup","completed","disputed","cancelled"] },
          meetupScheduledAt:    { type: "string", format: "date-time", nullable: true },
          meetupLocation:       { type: "string", nullable: true },
          completedAt:          { type: "string", format: "date-time", nullable: true },
          reviewWindowClosesAt: { type: "string", format: "date-time", nullable: true, description: "When the 7-day review window closes. Set on completion." },
          createdAt:            { type: "string", format: "date-time" },
        },
      },
      TradeReview: {
        type: "object",
        properties: {
          id:         { type: "string", format: "uuid" },
          tradeId:    { type: "string", format: "uuid" },
          reviewerId: { type: "string", format: "uuid" },
          revieweeId: { type: "string", format: "uuid" },
          rating:     { type: "integer", minimum: 1, maximum: 5 },
          comment:    { type: "string", nullable: true },
          tags:       { type: "array", items: { type: "string" }, description: "Quick-select tags chosen by the reviewer." },
          createdAt:  { type: "string", format: "date-time" },
        },
      },
      PublicTradeReview: {
        type: "object",
        description: "Revealed review shown on a user profile. Includes reviewer display info.",
        properties: {
          id:                  { type: "string", format: "uuid" },
          tradeId:             { type: "string", format: "uuid" },
          reviewerId:          { type: "string", format: "uuid" },
          revieweeId:          { type: "string", format: "uuid" },
          rating:              { type: "integer", minimum: 1, maximum: 5 },
          comment:             { type: "string", nullable: true },
          tags:                { type: "array", items: { type: "string" } },
          createdAt:           { type: "string", format: "date-time" },
          reviewerDisplayName: { type: "string", nullable: true },
          reviewerAvatarUrl:   { type: "string", nullable: true },
          tradeListingTitle:   { type: "string", nullable: true, description: "Title of the offer's target listing for trade context in review cards." },
          listingThumbnailUrl: { type: "string", nullable: true, description: "First listing image URL (by position) for the trade's target listing." },
        },
      },
      ReviewStatus: {
        type: "object",
        description: "Sealed review window status for a completed trade.",
        properties: {
          tradeId:        { type: "string", format: "uuid" },
          windowClosesAt: { type: "string", format: "date-time", nullable: true, description: "ISO timestamp when the 7-day review window closes." },
          windowOpen:     { type: "boolean", description: "True while the window is still open and reviews can be submitted." },
          revealed:       { type: "boolean", description: "True when both parties submitted or the window has closed." },
          myReview: {
            type: "object",
            properties: {
              submitted:   { type: "boolean" },
              submittedAt: { type: "string", format: "date-time", nullable: true },
            },
          },
          theirReview: {
            type: "object",
            description: "Only 'submitted' is exposed before reviews are revealed.",
            properties: {
              submitted: { type: "boolean" },
            },
          },
        },
      },
      Conversation: {
        type: "object",
        description: "Chats-tab row. Enriched with the offer, trade, other participant, last message, and unread count in one call.",
        properties: {
          id:    { type: "string", format: "uuid" },
          offer: {
            type: "object",
            nullable: true,
            properties: {
              id:           { type: "string", format: "uuid" },
              status:       { type: "string" },
              listing:      { type: "object", nullable: true },
              offeredItems: { type: "array", items: { type: "object" } },
            },
          },
          trade: {
            type: "object", nullable: true,
            properties: {
              id:                { type: "string", format: "uuid" },
              status:            { type: "string", enum: ["pending_meetup","completed","disputed","cancelled"] },
              meetupScheduledAt: { type: "string", format: "date-time", nullable: true },
              meetupLocation:    { type: "string", nullable: true },
            },
          },
          otherUser: {
            type: "object", nullable: true,
            properties: {
              id:          { type: "string", format: "uuid" },
              displayName: { type: "string" },
              avatarUrl:   { type: "string", nullable: true },
              isVerified:  { type: "boolean" },
            },
          },
          lastMessage: {
            type: "object", nullable: true,
            properties: {
              body:     { type: "string" },
              sentAt:   { type: "string", format: "date-time" },
              senderId: { type: "string", format: "uuid" },
              type:     { type: "string", enum: ["text", "image", "system"], default: "text" },
            },
          },
          unreadCount: { type: "integer" },
          updatedAt:   { type: "string", format: "date-time" },
        },
      },
      MeetupSuggestion: {
        type: "object",
        description: "A named transit stop suggested as a meetup point.",
        properties: {
          name:            { type: "string" },
          lat:             { type: "number" },
          lng:             { type: "number" },
          type:            { type: "string", description: "e.g. Train Station, Bus Stop, Tram Stop" },
          distanceMeters:  { type: "integer", description: "Distance from midpoint in metres" },
        },
      },
      MeetupSuggestionsResponse: {
        type: "object",
        properties: {
          midpoint: {
            type: "object", nullable: true,
            properties: { lat: { type: "number" }, lng: { type: "number" } },
          },
          suggestions: { type: "array", items: { $ref: "#/components/schemas/MeetupSuggestion" } },
          reason: {
            type: "string", nullable: true,
            enum: ["location_unavailable", "none_found", "overpass_error", "too_far"],
            description: "Populated when suggestions is empty to explain why",
          },
        },
      },
      InboxSummary: {
        type: "object",
        properties: {
          actionNeededOffers: { type: "integer", description: "Offers needing a response: seller pending, buyer countered" },
          unreadMessages:     { type: "integer", description: "Total unread messages across all conversations" },
          total:              { type: "integer", description: "Nav-badge count (actionNeededOffers + unreadMessages)" },
        },
      },
      Message: {
        type: "object",
        properties: {
          id:             { type: "string", format: "uuid" },
          conversationId: { type: "string", format: "uuid" },
          senderId:       { type: "string", format: "uuid" },
          body:           { type: "string" },
          type:           { type: "string", enum: ["text","image","system"] },
          readAt:         { type: "string", format: "date-time", nullable: true },
          createdAt:      { type: "string", format: "date-time" },
        },
      },
      Notification: {
        type: "object",
        properties: {
          id:        { type: "string", format: "uuid" },
          userId:    { type: "string", format: "uuid" },
          type:      { type: "string" },
          title:     { type: "string" },
          body:      { type: "string" },
          isRead:    { type: "boolean" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      SwipeStreak: {
        type: "object",
        properties: {
          currentStreak:        { type: "integer" },
          longestStreak:        { type: "integer" },
          lastSwipeDate:        { type: "string", format: "date", nullable: true },
          bonusSwipesRemaining: { type: "integer" },
        },
      },
      SponsoredAd: {
        type: "object",
        description: "Curated sponsored/house-ad card interleaved into the swipe deck.",
        properties: {
          id:                 { type: "string", format: "uuid" },
          sponsorName:        { type: "string" },
          tagline:            { type: "string" },
          ctaLabel:           { type: "string" },
          ctaColor:           { type: "string", description: "Hex color for the CTA button (e.g. \"#F59E0B\")." },
          ctaUrl:             { type: "string", nullable: true, description: "http(s) or app deep link opened when the CTA is tapped." },
          backgroundImageUrl: { type: "string", description: "Card background image; empty string renders a dark gradient." },
          weight:             { type: "integer", description: "Rotation weight; higher shows more often." },
        },
      },
      SponsoredAdsResponse: {
        type: "object",
        properties: {
          ads: { type: "array", items: { $ref: "#/components/schemas/SponsoredAd" } },
        },
      },
    },
    parameters: {
      limit: {
        name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 },
        description: "Number of items per page",
      },
      cursor: {
        name: "cursor", in: "query", schema: { type: "string" },
        description: "Opaque pagination cursor (base64url-encoded ISO timestamp)",
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    // ── Health ──────────────────────────────────────────────────────────────────
    "/api/healthz": {
      get: {
        tags: ["Meta"], summary: "Health check", security: [],
        responses: { "200": { description: "Service healthy" } },
      },
    },
    "/api/geo/me": {
      get: {
        tags: ["Geo"],
        summary: "Approximate country for this request",
        description:
          "Resolves ISO country from CDN headers (CF-IPCountry, etc.), else Singapore. Used by mobile when GPS is denied. Does not persist.",
        security: [],
        responses: {
          "200": {
            description: "Resolved geo",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/GeoMeResponse" },
              },
            },
          },
        },
      },
    },
    // ── Auth ────────────────────────────────────────────────────────────────────
    "/api/auth/register": {
      post: {
        tags: ["Auth"],
        summary: "Start email/password registration",
        description:
          "Stores pending credentials and emails a 6-digit OTP (10 minute TTL). " +
          "Call POST /api/auth/register/verify to create the account. Re-submitting the same email refreshes the OTP.",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object", required: ["email","password","name"],
                properties: {
                  email:    { type: "string", format: "email" },
                  password: { type: "string", minLength: 8 },
                  name:     { type: "string", minLength: 1, maxLength: 80 },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Verification email sent" },
          "400": { description: "Validation error" },
          "409": { description: "Email already registered" },
          "503": { description: "Unable to send verification email" },
        },
      },
    },
    "/api/auth/register/verify": {
      post: {
        tags: ["Auth"],
        summary: "Complete registration with email OTP",
        description: "Redeems the 6-digit OTP from the signup email. Max 5 attempts. Field name `token` is the OTP.",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "token"],
                properties: {
                  email: { type: "string", format: "email" },
                  token: { type: "string", description: "6-digit OTP from email", minLength: 1 },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Account created", content: { "application/json": { schema: { properties: { accessToken: { type: "string" }, refreshToken: { type: "string" }, user: { $ref: "#/components/schemas/User" } } } } } },
          "400": { description: "Invalid or expired verification code" },
          "409": { description: "Email already registered" },
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Auth"], summary: "Log in", security: [],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["email","password"], properties: { email: { type: "string", format: "email" }, password: { type: "string" } } } } },
        },
        responses: {
          "200": { description: "Tokens issued" },
          "401": { description: "Invalid credentials" },
        },
      },
    },
    "/api/auth/social": {
      post: {
        tags: ["Auth"],
        summary: "Log in or sign up with a social provider",
        description:
          "Verifies a Google ID token, Facebook access token, or Apple identity token. When the provider email matches an existing account (including email/password registration), tokens are issued for that account without a password check; the password remains valid until reset. Google requires a verified email. Apple requires `nonce` (raw value whose SHA-256 matches the token claim); later Apple sign-ins are matched by the stored Apple user id when the JWT omits email.",
        security: [],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["provider","idToken"], properties: { provider: { type: "string", enum: ["google","facebook","apple"] }, idToken: { type: "string", description: "Google ID token, Facebook access token, or Apple identity token" }, nonce: { type: "string", description: "Required for Apple: raw nonce whose SHA-256 hex matches the identity token nonce claim" }, fullName: { type: "string", description: "Apple full name from the first authorization only" }, email: { type: "string", format: "email", description: "Ignored for identity; Apple email is taken from the identity token" } } } } },
        },
        responses: {
          "200": { description: "Tokens issued (existing or newly created account)", content: { "application/json": { schema: { properties: { accessToken: { type: "string" }, refreshToken: { type: "string" }, user: { $ref: "#/components/schemas/User" } } } } } },
          "400": { description: "Validation error" },
          "401": { description: "Invalid social token" },
          "502": { description: "Provider unreachable" },
          "503": { description: "Provider not configured" },
        },
      },
    },
    "/api/auth/refresh": {
      post: {
        tags: ["Auth"], summary: "Refresh access token", security: [],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["refreshToken"], properties: { refreshToken: { type: "string" } } } } } },
        responses: { "200": { description: "New token pair" }, "401": { description: "Invalid or expired refresh token" } },
      },
    },
    "/api/auth/logout": {
      post: {
        tags: ["Auth"], summary: "Log out (discard tokens)",
        responses: { "204": { description: "Logged out" } },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["Auth"], summary: "Get own account",
        responses: { "200": { description: "Current user", content: { "application/json": { schema: { properties: { user: { $ref: "#/components/schemas/User" } } } } } } },
      },
    },
    "/api/auth/forgot-password": {
      post: {
        tags: ["Auth"],
        summary: "Request password reset OTP email",
        description:
          "If an account exists, emails a 6-digit OTP (10 minute TTL) via Resend. " +
          "Always returns 200 for valid email format (anti-enumeration), except 503 when email delivery fails for an existing account.",
        security: [],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["email"], properties: { email: { type: "string", format: "email" } } } } } },
        responses: {
          "200": { description: "Generic success (prevents enumeration)" },
          "503": { description: "Unable to send reset email (account exists but mailer failed)" },
        },
      },
    },
    "/api/auth/reset-password": {
      post: {
        tags: ["Auth"],
        summary: "Reset password with email OTP",
        description: "Redeems the 6-digit OTP from the reset email. Max 5 attempts. Field name `token` is the OTP.",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "token", "newPassword"],
                properties: {
                  email: { type: "string", format: "email" },
                  token: { type: "string", description: "6-digit OTP from email", minLength: 1 },
                  newPassword: { type: "string", minLength: 8 },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Password reset" },
          "400": { description: "Invalid or expired reset code" },
        },
      },
    },
    "/api/auth/device-token": {
      post: {
        tags: ["Auth"], summary: "Register push notification token",
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["token","platform"], properties: { token: { type: "string" }, platform: { type: "string", enum: ["ios","android","web"] } } } } } },
        responses: { "204": { description: "Token registered" } },
      },
    },
    "/api/presence/heartbeat": {
      post: {
        tags: ["Presence"],
        summary: "Report app foreground/background and push-enabled state",
        description:
          "Upserts user_presence on app resume/pause (no periodic polling). " +
          "Foreground cancels pending activity-email outbox rows. " +
          "pushEnabled should reflect in-app preference AND OS permission.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["state", "pushEnabled"],
                properties: {
                  state: { type: "string", enum: ["foreground", "background"] },
                  pushEnabled: { type: "boolean" },
                },
              },
            },
          },
        },
        responses: {
          "204": { description: "Presence recorded" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/api/account": {
      delete: {
        tags: ["Account"],
        summary: "Permanently delete own account",
        description:
          "Hard-deletes the authenticated user and purges offers, trades, chats, and reviews involving them. Counterparties on open deals receive cancel notifications. Irreversible. Segregated from profile PATCH /api/users/me.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["confirm"],
                properties: {
                  confirm: { type: "boolean", enum: [true], description: "Must be true to proceed." },
                  password: { type: "string", description: "Current password (recommended for email/password accounts)." },
                },
              },
            },
          },
        },
        responses: {
          "204": { description: "Account deleted" },
          "400": { description: "Validation error (confirm missing)" },
          "401": { description: "Invalid password or missing auth" },
        },
      },
    },
    // ── Users ────────────────────────────────────────────────────────────────────
    "/api/users/me": {
      get: {
        tags: ["Users"], summary: "Get own profile",
        responses: { "200": { description: "Full profile", content: { "application/json": { schema: { $ref: "#/components/schemas/UserProfile" } } } } },
      },
      patch: {
        tags: ["Users"], summary: "Update own profile",
        description: "Accepts only user-editable fields. Stats (totalTrades, ratingSum, ratingCount, isPhoneVerified, completionRate, avgResponseMinutes) are server-managed and will be ignored if sent.",
        requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateProfileRequest" } } } },
        responses: { "200": { description: "Updated profile", content: { "application/json": { schema: { $ref: "#/components/schemas/UserProfile" } } } } },
      },
    },
    "/api/users/me/following": {
      get: {
        tags: ["Users"], summary: "List users the caller follows",
        parameters: [
          { $ref: "#/components/parameters/limit" },
          { $ref: "#/components/parameters/cursor" },
        ],
        responses: {
          "200": {
            description: "Paginated following list, newest first.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    items: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          userId:      { type: "string", format: "uuid" },
                          displayName: { type: "string" },
                          avatarUrl:   { type: "string", nullable: true },
                          followedAt:  { type: "string", format: "date-time" },
                          alertsMuted: { type: "boolean", description: "True when listing alerts for this person are muted." },
                        },
                      },
                    },
                    nextCursor: { type: "string", nullable: true },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/users/me/followers": {
      get: {
        tags: ["Users"], summary: "List users who follow the caller",
        parameters: [
          { $ref: "#/components/parameters/limit" },
          { $ref: "#/components/parameters/cursor" },
        ],
        responses: {
          "200": { description: "Paginated followers, newest first." },
        },
      },
    },
    "/api/users/me/suggestions": {
      get: {
        tags: ["Users"], summary: "Suggest sellers in the caller's interest categories",
        responses: {
          "200": { description: "Up to 10 sellers the caller does not follow yet." },
        },
      },
    },
    "/api/users/{userId}": {
      get: {
        tags: ["Users"], summary: "Get public profile", security: [],
        description: "Returns public fields only. lat/lng are stripped; a computed `rating` (ratingSum / ratingCount) and a `hasLocation` flag are added. When authenticated, includes `isFollowing` plus follower/following counts.",
        parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "Public profile", content: { "application/json": { schema: { $ref: "#/components/schemas/PublicUserProfile" } } } },
          "404": { description: "Not found" },
        },
      },
    },
    "/api/users/{userId}/follow": {
      post: {
        tags: ["Users"], summary: "Follow a user",
        description: "Idempotent. Rejects self-follow and block relationships.",
        parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "201": { description: "Follow created" },
          "200": { description: "Already following" },
          "400": { description: "Cannot follow yourself" },
          "403": { description: "Blocked either way" },
          "404": { description: "User not found" },
        },
      },
      delete: {
        tags: ["Users"], summary: "Unfollow a user",
        description: "Idempotent — 204 even if not following.",
        parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "204": { description: "Unfollowed" },
        },
      },
      patch: {
        tags: ["Users"], summary: "Mute or unmute alerts for one follow",
        description: "Keeps the follow and discovery boost. Only suppresses activity alerts.",
        parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["alertsMuted"],
                properties: { alertsMuted: { type: "boolean" } },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated mute flag" },
          "404": { description: "Not following this user" },
        },
      },
    },
    "/api/users/{userId}/listings": {
      get: {
        tags: ["Users"], summary: "List a user's non-deleted listings (seller closet)",
        security: [],
        parameters: [
          { name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          { $ref: "#/components/parameters/limit" },
          { $ref: "#/components/parameters/cursor" },
        ],
        responses: {
          "200": {
            description: "Paginated listings with a total count for the closet header.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    items:      { type: "array", items: { $ref: "#/components/schemas/BarterListing" } },
                    nextCursor: { type: "string", nullable: true },
                    total:      { type: "integer", description: "Total non-deleted listings for this user (for the '8 listings' header)." },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/users/{userId}/reviews": {
      get: {
        tags: ["Users"], summary: "List a user's revealed reviews",
        description: "Returns only revealed reviews — those where both parties submitted or the 7-day window closed. Includes reviewer display name and avatar.",
        security: [],
        parameters: [
          { name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          { $ref: "#/components/parameters/limit" },
          { $ref: "#/components/parameters/cursor" },
        ],
        responses: {
          "200": {
            description: "Paginated revealed reviews",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    items:      { type: "array", items: { $ref: "#/components/schemas/PublicTradeReview" } },
                    nextCursor: { type: "string", nullable: true },
                  },
                },
              },
            },
          },
        },
      },
    },
    // ── Media (S3 presign) ───────────────────────────────────────────────────────
    "/api/media/status": {
      get: {
        tags: ["Media"],
        summary: "S3 upload configuration status",
        security: [],
        responses: { "200": { description: "configured flag and allowed content types" } },
      },
    },
    "/api/media/presign": {
      post: {
        tags: ["Media"],
        summary: "Create presigned S3 upload URL(s) for listing images",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                oneOf: [
                  {
                    type: "object",
                    required: ["contentType"],
                    properties: {
                      contentType: { type: "string", example: "image/jpeg" },
                      filename: { type: "string" },
                    },
                  },
                  {
                    type: "object",
                    required: ["files"],
                    properties: {
                      files: {
                        type: "array",
                        maxItems: 10,
                        items: {
                          type: "object",
                          required: ["contentType"],
                          properties: {
                            contentType: { type: "string" },
                            filename: { type: "string" },
                          },
                        },
                      },
                    },
                  },
                ],
              },
            },
          },
        },
        responses: {
          "200": { description: "Presigned upload URL and public URL" },
          "503": { description: "S3 not configured" },
        },
      },
    },
    // ── Categories & Listings ────────────────────────────────────────────────────
    "/api/categories": {
      get: { tags: ["Listings"], summary: "Get category tree", security: [], responses: { "200": { description: "Category list", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Category" } } } } } } },
    },
    "/api/listings": {
      get: {
        tags: ["Listings"], summary: "Browse / search listing feed", security: [],
        parameters: [
          { name: "q", in: "query", schema: { type: "string" }, description: "Search query" },
          { name: "categoryId", in: "query", schema: { type: "string", format: "uuid" } },
          { $ref: "#/components/parameters/limit" }, { $ref: "#/components/parameters/cursor" },
        ],
        responses: { "200": { description: "Paginated listings", content: { "application/json": { schema: { $ref: "#/components/schemas/ListingFeedResponse" } } } } },
      },
      post: {
        tags: ["Listings"], summary: "Create a listing",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object", required: ["title","condition","categoryId"],
                properties: {
                  title: { type: "string", maxLength: 200 },
                  description: { type: "string", maxLength: 10000 },
                  category: { type: "string", description: "Optional display label; defaults to category name" },
                  categoryId: { type: "string", format: "uuid", description: "Required categories.id UUID" },
                  condition: { type: "string", enum: ["new","like_new","great","good","fair"] },
                  estimatedValue: {
                    type: "number",
                    description:
                      "Legacy dollar estimate — converted once to cents. Prefer estimatedValueCents.",
                  },
                  estimatedValueCents: {
                    type: "integer",
                    description: "Canonical listing value in integer cents.",
                  },
                  acceptCashTopUps: { type: "boolean" },
                  isGiveaway: {
                    type: "boolean",
                    description:
                      "Free giveaway. When true, value is stored as 0 and wanted/cash fields are cleared.",
                  },
                  isSwipeOnly: { type: "boolean" },
                  wantedCategoryIds: { type: "array", items: { type: "string", format: "uuid" } },
                  wantedCategories: { type: "array", items: { type: "string" } },
                  wantedFreeText: { type: "string" },
                  details: {
                    type: "object",
                    properties: { ageRange: { type: "string" }, brand: { type: "string" } },
                  },
                  location: {
                    type: "object",
                    properties: {
                      lat: { type: "number" }, lng: { type: "number" },
                      address: { type: "string" }, city: { type: "string" },
                      state: { type: "string" }, country: { type: "string" },
                      postalCode: { type: "string" },
                    },
                  },
                  images: { type: "array", items: { type: "string" } },
                },
              },
            },
          },
        },
        responses: { "201": { description: "Listing created", content: { "application/json": { schema: { type: "object", properties: { listing: { $ref: "#/components/schemas/BarterListing" } } } } } } },
      },
    },
    "/api/listings/spotlight": {
      get: {
        tags: ["Listings"],
        summary: "Most swiped and viewed listing photos",
        description:
          "Public. Returns up to 100 active listings that have a photo, ordered by " +
          "right-swipe count, then view count, then newest. Each item is an id, title, " +
          "and cover image URL for the marketing-site background. No auth.",
        security: [],
        responses: {
          "200": {
            description: "Spotlight photos",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["items"],
                  properties: {
                    items: {
                      type: "array",
                      maxItems: 100,
                      items: {
                        type: "object",
                        required: ["id", "title", "imageUrl"],
                        properties: {
                          id: { type: "string", format: "uuid" },
                          title: { type: "string" },
                          imageUrl: { type: "string", format: "uri" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/listings/trending": {
      get: {
        tags: ["Listings"],
        summary: "Trending listings plus recent others",
        description:
          "Returns up to 20 active listings ordered by right_swipe_count desc (trending), " +
          "plus additional recent active listings excluding those already in trending. " +
          "When lat/lng/radius are supplied, filtering and distance calculation happen server-side. " +
          "Auth is optional (same optionalAuth as the main feed).",
        security: [],
        parameters: [
          { name: "lat", in: "query", schema: { type: "number" } },
          { name: "lng", in: "query", schema: { type: "number" } },
          { name: "radius", in: "query", schema: { type: "number", minimum: 0 }, description: "Radius in miles" },
        ],
        responses: {
          "200": {
            description: "Trending and recent listings",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["trending", "others"],
                  properties: {
                    trending: {
                      type: "array",
                      items: {
                        allOf: [
                          { $ref: "#/components/schemas/BarterListing" },
                          { type: "object", properties: { distance_miles: { type: "number", nullable: true } } },
                        ],
                      },
                      description: "Highest right-swipe counts first",
                    },
                    others: {
                      type: "array",
                      items: {
                        allOf: [
                          { $ref: "#/components/schemas/BarterListing" },
                          { type: "object", properties: { distance_miles: { type: "number", nullable: true } } },
                        ],
                      },
                      description: "Recent active listings not already in trending",
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/listings/suggest-from-images": {
      post: {
        tags: ["Listings"],
        summary: "AI-suggest listing fields from uploaded photo URLs",
        description:
          "Auth required. Accepts public https image URLs from POST /api/media/presign. " +
          "Returns draft title, description, category, condition, brand, age, estimated value " +
          "(depreciated used/trade cents), and wanted categories. Does not create a listing. " +
          "Rate-limited per rolling hour (AI_DRAFT_USER_LIMIT_MAX per user, " +
          "AI_DRAFT_PHOTO_SET_LIMIT_MAX per photo set; defaults 8 and 2). " +
          "Returns 503 when barter-ai / Gemini is unconfigured.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["imageUrls"],
                properties: {
                  imageUrls: {
                    type: "array",
                    minItems: 1,
                    maxItems: 5,
                    items: { type: "string", format: "uri" },
                  },
                  country: {
                    type: "string",
                    minLength: 2,
                    maxLength: 2,
                    description: "ISO country for pricing context (default from request geo)",
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Suggestion payload",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    description: { type: "string" },
                    categoryId: { type: "string", format: "uuid" },
                    category: { type: "string" },
                    categorySlug: { type: "string" },
                    condition: {
                      type: "string",
                      enum: ["new", "like_new", "great", "good", "fair"],
                    },
                    brand: { type: "string", nullable: true },
                    ageRange: { type: "string", nullable: true },
                    estimatedValueCents: { type: "integer", nullable: true },
                    pricingRationale: { type: "string", nullable: true },
                    wantedCategoryIds: {
                      type: "array",
                      items: { type: "string", format: "uuid" },
                    },
                    wantedCategories: {
                      type: "array",
                      items: { type: "string" },
                    },
                    wantedCategorySlugs: {
                      type: "array",
                      items: { type: "string" },
                    },
                    wantedFreeText: { type: "string", nullable: true },
                    confidence: { type: "number" },
                  },
                },
              },
            },
          },
          "400": { description: "Validation error" },
          "401": { description: "Unauthorized" },
          "503": { description: "AI suggest unavailable" },
        },
      },
    },
    "/api/listings/from-place": {
      post: {
        tags: ["Listings"],
        summary: "Create a listing from a tapped place suggestion",
        description:
          "Requires a place row from GET /api/places/suggestions. Units are rejected. " +
          "Blocks save as the surrounding area name; public venues keep their label. " +
          "Existing POST /api/listings remains unchanged for legacy clients.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["title", "categoryId", "place"],
                properties: {
                  title: { type: "string" },
                  categoryId: { type: "string", format: "uuid" },
                  place: {
                    type: "object",
                    required: ["label", "lat", "lng", "pinKind"],
                    properties: {
                      label: { type: "string" },
                      lat: { type: "number" },
                      lng: { type: "number" },
                      pinKind: { type: "string", enum: ["area", "venue"] },
                      countryCode: { type: "string", minLength: 2, maxLength: 2 },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Listing created" },
          "400": { description: "Missing place, unit label, or invalid body" },
          "401": { description: "Unauthorized" },
          "409": { description: "isGiveaway requested — use POST /api/giveaways" },
        },
      },
    },
    "/api/giveaways": {
      post: {
        tags: ["Giveaways"],
        summary: "Create a free giveaway listing from a tapped place",
        description:
          "Forces is_giveaway with zero value and empty wants. Barter creates stay on POST /api/listings/from-place.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["title", "categoryId", "place"],
                properties: {
                  title: { type: "string" },
                  categoryId: { type: "string", format: "uuid" },
                  place: {
                    type: "object",
                    required: ["label", "lat", "lng", "pinKind"],
                    properties: {
                      label: { type: "string" },
                      lat: { type: "number" },
                      lng: { type: "number" },
                      pinKind: { type: "string", enum: ["area", "venue"] },
                      countryCode: { type: "string", minLength: 2, maxLength: 2 },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Giveaway created" },
          "400": { description: "Validation or moderation error" },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/api/giveaways/{listingId}": {
      patch: {
        tags: ["Giveaways"],
        summary: "Edit a free giveaway listing",
        description:
          "Send isGiveaway:false with estimatedValueCents to convert to a barter listing in place (same id/photos), or isGiveaway:true on a barter listing to make it free.",
        parameters: [
          { name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        responses: {
          "200": { description: "Updated" },
          "409": { description: "Not a giveaway — use PATCH /api/listings/:id" },
        },
      },
    },
    "/api/giveaways/{listingId}/interest": {
      post: {
        tags: ["Giveaways"],
        summary: "Send interest on a free listing (no items or cash)",
        parameters: [
          { name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  swipeId: { type: "string", format: "uuid" },
                  buyerNote: { type: "string", maxLength: 500 },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Interest created (offer row)" },
          "409": { description: "Not a giveaway — use POST /api/offers" },
        },
      },
    },
    "/api/giveaways/interests/{interestId}/accept": {
      post: {
        tags: ["Giveaways"],
        summary: "Accept one giveaway interest; closes listing and declines others",
        parameters: [
          { name: "interestId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        responses: {
          "200": { description: "Trade and conversation created" },
          "409": { description: "Not a giveaway interest" },
        },
      },
    },
    "/api/giveaways/interests/{interestId}/decline": {
      post: {
        tags: ["Giveaways"],
        summary: "Decline a giveaway interest",
        parameters: [
          { name: "interestId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        responses: {
          "204": { description: "Declined" },
          "409": { description: "Not a giveaway interest" },
        },
      },
    },
    "/api/listings/map": {
      get: {
        tags: ["Listings"],
        summary: "Nearby map pins (public place or area cell)",
        description:
          "Returns public location_city, map_pin, and distance for listings in radius. " +
          "Venue pins use the stored place; area and legacy rows use a ~100 m cell. " +
          "Exact coordinates, address, and postal code are never returned.",
        security: [],
        parameters: [
          { name: "lat", in: "query", required: true, schema: { type: "number" } },
          { name: "lng", in: "query", required: true, schema: { type: "number" } },
          { name: "radius", in: "query", required: true, schema: { type: "number", exclusiveMinimum: 0 }, description: "Radius in miles" },
          {
            name: "limit",
            in: "query",
            description: "Optional cap. When omitted, every pin in the radius is returned.",
            schema: { type: "integer", minimum: 1 },
          },
        ],
        responses: {
          "200": {
            description: "Map listings",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["listings"],
                  properties: {
                    listings: {
                      type: "array",
                      items: {
                        type: "object",
                        required: ["id", "title", "location_city", "map_pin", "distance_miles"],
                        properties: {
                          id: { type: "string", format: "uuid" },
                          title: { type: "string" },
                          location_city: { type: "string" },
                          map_pin: {
                            type: "object",
                            required: ["lat", "lng", "precision"],
                            properties: {
                              lat: { type: "number" },
                              lng: { type: "number" },
                              precision: { type: "string", enum: ["area", "venue"] },
                            },
                          },
                          distance_miles: { type: "number" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid query" },
        },
      },
    },
    "/api/places/suggestions": {
      get: {
        tags: ["Places"],
        summary: "Selectable place suggestions for onboarding and create-listing",
        description:
          "Units are omitted. Blocks return as the surrounding area name. " +
          "Public places (stations, malls, parks, neighbourhoods) return as themselves.",
        security: [],
        parameters: [
          { name: "q", in: "query", required: true, schema: { type: "string", minLength: 2 } },
          { name: "country", in: "query", schema: { type: "string", minLength: 2, maxLength: 2 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 15 } },
        ],
        responses: {
          "200": {
            description: "Suggestion rows",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["suggestions"],
                  properties: {
                    suggestions: {
                      type: "array",
                      items: {
                        type: "object",
                        required: ["label", "lat", "lng", "pinKind", "placeType"],
                        properties: {
                          label: { type: "string" },
                          lat: { type: "number" },
                          lng: { type: "number" },
                          pinKind: { type: "string", enum: ["area", "venue"] },
                          placeType: { type: "string" },
                          countryCode: { type: "string", nullable: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid query" },
        },
      },
    },
    "/api/listings/{listingId}": {
      get: {
        tags: ["Listings"], summary: "Get listing detail", security: [],
        description: "Returns the full BarterListing with an embedded `seller` card (SellerSnapshot). No extra round-trip needed for the seller mini-card. seller is null only if the user profile is missing.",
        parameters: [{ name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": {
            description: "Listing detail",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    listing: { $ref: "#/components/schemas/BarterListing" },
                    id:      { type: "string", format: "uuid", description: "Legacy flat field — use listing.id." },
                    title:   { type: "string",                 description: "Legacy flat field — use listing.title." },
                    status:  { type: "string",                 description: "Legacy flat field — use listing.status." },
                    images:  { type: "array", items: { type: "string", format: "uri" }, description: "Legacy flat field — use listing.images." },
                  },
                },
              },
            },
          },
          "404": { description: "Not found" },
        },
      },
      patch: {
        tags: ["Listings"], summary: "Update listing (Edit Listing screen)",
        description: "Partial update for the Edit Listing form — all fields optional. Caller must own the listing. Close via POST /sold or DELETE. Location only via tapped `place` (same PDPA rules as POST /from-place). Photos via POST/DELETE images.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  title:               { type: "string", maxLength: 200 },
                  description:         { type: "string", maxLength: 10000 },
                  category:            { type: "string", description: "Display label (optional when categoryId is set)." },
                  categoryId:          { type: "string", format: "uuid", description: "categories.id UUID when changing category." },
                  condition:           { type: "string", enum: ["new","like_new","great","good","fair"] },
                  estimatedValue: {
                    type: "number",
                    description:
                      "Legacy dollar estimate — converted once to cents. Prefer estimatedValueCents.",
                  },
                  estimatedValueCents: {
                    type: "integer",
                    description: "Canonical listing value in integer cents.",
                  },
                  wantedCategoryIds:   { type: "array", items: { type: "string", format: "uuid" }, description: "Open to trade for — category UUIDs." },
                  wantedCategories:    { type: "array", items: { type: "string" }, description: "Open to trade for — display labels (e.g. 'Vintage Clothing', 'Sneakers')." },
                  isGiveaway:          { type: "boolean", description: "Convert barter ↔ free in place. Making it free zeroes value/wants; leaving free requires estimatedValueCents." },
                  acceptCashTopUps:    { type: "boolean" },
                  details:             { type: "object", properties: { ageRange: { type: "string" }, brand: { type: "string" } } },
                  status:              { type: "string", enum: ["active", "paused"], description: "Pause or re-list (active ↔ paused only)." },
                  place: {
                    type: "object",
                    description: "Tapped suggestion from GET /api/places/suggestions.",
                    required: ["label", "lat", "lng", "pinKind"],
                    properties: {
                      label: { type: "string" },
                      lat: { type: "number" },
                      lng: { type: "number" },
                      pinKind: { type: "string", enum: ["area", "venue"] },
                      countryCode: { type: "string", minLength: 2, maxLength: 2 },
                      placeType: { type: "string" },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated listing.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    listing: { $ref: "#/components/schemas/BarterListing" },
                    id:      { type: "string", format: "uuid", description: "Legacy flat field — prefer listing.id." },
                    title:   { type: "string",                 description: "Legacy flat field — prefer listing.title." },
                    status:  { type: "string",                 description: "Legacy flat field — prefer listing.status." },
                  },
                },
              },
            },
          },
          "400": { description: "Validation error." },
          "403": { description: "Forbidden — caller does not own the listing." },
          "404": { description: "Listing not found." },
        },
      },
      delete: {
        tags: ["Listings"], summary: "Delete listing (soft)",
        description: "Soft-deletes the listing (status → deleted). All pending offers are automatically denied and each buyer is notified.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "204": { description: "Listing deleted and pending offers declined." },
          "403": { description: "Forbidden — caller does not own the listing." },
          "404": { description: "Listing not found." },
          "409": { description: "Listing is already deleted." },
        },
      },
    },
    "/api/listings/{listingId}/sold": {
      post: {
        tags: ["Listings"], summary: "Mark listing as sold / traded",
        description: "Closes the listing (status → traded). All remaining pending offers are automatically denied with a notification to each buyer. When soldMethod is `traded_on_barter` the seller's `totalTrades` count is incremented. The `shareWin` flag is echoed back for the mobile client to decide whether to show a trade-story composer.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["soldMethod"],
                properties: {
                  soldMethod:       { type: "string", enum: ["traded_on_barter", "sold_for_cash", "given_away"], description: "How the item left the seller's hands." },
                  tradedWithUserId: { type: "string", format: "uuid", description: "UUID of the user traded with (traded_on_barter only). Optional — links the closed deal to a known SwapHaven user." },
                  shareWin:         { type: "boolean", default: false, description: "When true the mobile client should show a trade-story composer after this call." },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Listing marked as sold.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    listing:    { $ref: "#/components/schemas/BarterListing" },
                    id:         { type: "string", format: "uuid" },
                    status:     { type: "string", enum: ["traded"] },
                    soldMethod: { type: "string", enum: ["traded_on_barter", "sold_for_cash", "given_away"] },
                    shareWin:   { type: "boolean" },
                  },
                },
              },
            },
          },
          "403": { description: "Forbidden — caller does not own the listing." },
          "404": { description: "Listing not found." },
          "409": { description: "Listing already sold or deleted." },
        },
      },
    },
    "/api/listings/{listingId}/stats": {
      get: {
        tags: ["Listings"],
        summary: "Owner listing analytics",
        description:
          "Owner-only. Returns view_count, save_count, and offer_count (pending + countered + accepted) for My Listing Detail. Not included on public GET /api/listings/{id}.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": {
            description: "Owner analytics for the listing.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    view_count:  { type: "integer" },
                    save_count:  { type: "integer", description: "Users who saved this listing." },
                    offer_count: { type: "integer", description: "Offers in pending, countered, or accepted status." },
                  },
                  required: ["view_count", "save_count", "offer_count"],
                },
              },
            },
          },
          "403": { description: "Forbidden — caller does not own the listing." },
          "404": { description: "Listing not found." },
        },
      },
    },
    "/api/listings/{listingId}/trade-partners": {
      get: {
        tags: ["Listings"],
        summary: "List trade partner candidates for Mark as Sold",
        description: "Owner-only. Returns distinct buyers who have ever made an offer on this listing (any status), for the Mark as Sold partner picker.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": {
            description: "Distinct offer buyers for this listing.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    partners: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          id:          { type: "string", format: "uuid" },
                          displayName: { type: "string" },
                          avatarUrl:   { type: "string", nullable: true },
                        },
                        required: ["id", "displayName"],
                      },
                    },
                  },
                  required: ["partners"],
                },
              },
            },
          },
          "403": { description: "Forbidden — caller does not own the listing." },
          "404": { description: "Listing not found." },
        },
      },
    },
    "/api/listings/{listingId}/related": {
      get: {
        tags: ["Listings"],
        summary: "Related listings for a detail page",
        description:
          "Personalized similar listings based on the viewer's swipes, saves, views, and onboarding interests. Falls back to same category and similar value when ranking is unavailable. Never includes the seed listing or the seller's other items (those appear in closet).",
        parameters: [
          { name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 30, default: 10 } },
        ],
        responses: {
          "200": {
            description: "Related listing cards.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    listings: { type: "array", items: { $ref: "#/components/schemas/BarterListing" } },
                  },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
          "404": { description: "Listing not found." },
        },
      },
    },
    "/api/listings/{listingId}/view": {
      post: {
        tags: ["Listings"], summary: "Increment view counter",
        description: "Fire-and-forget view ping. Responds 204 immediately; increments listings.view_count and upserts listing_views for the viewer (skipped for the owner). Requires auth.",
        parameters: [{ name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "204": { description: "View counted (or silently ignored for deleted listings)." },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/api/listings/{listingId}/images": {
      post: { tags: ["Listings"], summary: "Add photo to listing", parameters: [{ name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["url"], properties: { url: { type: "string", format: "uri" }, position: { type: "integer" } } } } } }, responses: { "201": { description: "Image added" } } },
    },
    "/api/listings/{listingId}/images/{imageId}": {
      delete: { tags: ["Listings"], summary: "Remove photo", parameters: [{ name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { name: "imageId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "204": { description: "Image removed" } } },
    },
    // ── Swipe ────────────────────────────────────────────────────────────────────
    "/api/swipe/deck": {
      get: {
        tags: ["Swipe"],
        summary: "Get a page of swipe deck cards",
        description:
          "Returns active listings in the viewer's country. Auth is optional: signed-in viewers use profile locationCountry (CDN header or Singapore when missing, then persisted) and exclude own/swiped/blocked listings. Guests use the CDN country header, else Singapore, and do not persist. Listings with empty location_country are included for legacy parity with nearby; other-country codes are still excluded. Recording a swipe still requires auth.",
        parameters: [
          {
            name: "excludeIds",
            in: "query",
            required: false,
            style: "form",
            explode: true,
            schema: {
              oneOf: [
                { type: "string", description: "Comma-separated listing UUIDs already in the client deck" },
                { type: "array", items: { type: "string", format: "uuid" } },
              ],
            },
            description: "Listing IDs already held in the client deck (for prefetch pages).",
          },
          {
            name: "category",
            in: "query",
            required: false,
            schema: { type: "string" },
            description:
              "Browse category slug (e.g. electronics). Omit or pass `all` for an unfiltered deck.",
          },
        ],
        responses: {
          "200": {
            description: "Swipe cards",
            content: { "application/json": { schema: { $ref: "#/components/schemas/SwipeDeckResponse" } } },
          },
          "400": { description: "Invalid excludeIds"           },
        },
      },
    },
    "/api/swipe/recycle-left": {
      post: {
        tags: ["Swipe"],
        summary: "Reset left-pass swipes so those listings reappear in the deck",
        description:
          "Deletes the caller's left (pass) swipe rows only. Right and super swipes are unchanged. The next GET /api/swipe/deck treats those listings as unseen.",
        responses: {
          "200": {
            description: "Left passes recycled",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    recycledCount: { type: "integer" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/swipe": {
      post: {
        tags: ["Swipe"], summary: "Record a swipe",
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["listingId","direction"], properties: { listingId: { type: "string", format: "uuid" }, direction: { type: "string", enum: ["left","right"] } } } } } },
        responses: {
          "201": { description: "Swipe recorded" },
          "429": { description: "Daily swipe limit reached" },
        },
      },
    },
    "/api/swipe/{swipeId}": {
      delete: {
        tags: ["Swipe"],
        summary: "Undo a left (pass) swipe",
        description:
          "Deletes the caller's left swipe so the listing can reappear in the deck. Restores daily/bonus quota. Right swipes cannot be undone.",
        parameters: [
          {
            name: "swipeId",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": {
            description: "Pass undone",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    swipeId: { type: "string", format: "uuid" },
                    listingId: { type: "string", format: "uuid" },
                    remainingSwipesToday: { type: "integer" },
                    bonusSwipesAvailable: { type: "integer" },
                  },
                },
              },
            },
          },
          "400": { description: "Not a left swipe or invalid id" },
          "403": { description: "Swipe belongs to another user" },
          "404": { description: "Swipe not found" },
        },
      },
    },
    "/api/swipe/streak": {
      get: { tags: ["Swipe"], summary: "Get swipe streak", responses: { "200": { description: "Streak info", content: { "application/json": { schema: { $ref: "#/components/schemas/SwipeStreak" } } } } } },
    },
    // ── Saved ────────────────────────────────────────────────────────────────────
    "/api/saved": {
      get: {
        tags: ["Saved"],
        summary: "List saved listings",
        description: "Returns the caller's saved-for-later listings (active only), newest first.",
        parameters: [{ $ref: "#/components/parameters/limit" }, { $ref: "#/components/parameters/cursor" }],
        responses: {
          "200": {
            description: "Paginated saved listings",
            content: { "application/json": { schema: { $ref: "#/components/schemas/SavedListResponse" } } },
          },
        },
      },
    },
    "/api/saved/{listingId}": {
      post: {
        tags: ["Saved"],
        summary: "Save a listing for later",
        description: "Idempotent. Cannot save own listings. Independent of swipe pass/like.",
        parameters: [{ name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "Already saved" },
          "201": { description: "Saved" },
          "400": { description: "Own listing or inactive" },
          "404": { description: "Listing not found" },
        },
      },
      delete: {
        tags: ["Saved"],
        summary: "Unsave a listing",
        description: "Idempotent — always 204.",
        parameters: [{ name: "listingId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: { "204": { description: "Unsaved (or was not saved)" } },
      },
    },
    // ── Safety (report / block) ────────────────────────────────────────────────
    "/api/blocks": {
      get: {
        tags: ["Safety"],
        summary: "List users the caller has blocked",
        responses: {
          "200": {
            description: "Blocked user ids",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    items: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          id: { type: "string", format: "uuid" },
                          blockedUserId: { type: "string", format: "uuid" },
                          createdAt: { type: "string", format: "date-time" },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/blocks/{userId}": {
      post: {
        tags: ["Safety"],
        summary: "Block a user (one-way hide)",
        description:
          "Idempotent. Hides the blocked user's listings/offers/chats for the caller only. " +
          "Does not ban them on the platform.",
        parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "Already blocked" },
          "201": { description: "Blocked" },
          "400": { description: "Cannot block self" },
          "404": { description: "User not found" },
        },
      },
      delete: {
        tags: ["Safety"],
        summary: "Unblock a user",
        description: "Idempotent — always 204.",
        parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: { "204": { description: "Unblocked" } },
      },
    },
    "/api/reports": {
      post: {
        tags: ["Safety"],
        summary: "Queue a content report for human review",
        description:
          "Stores a pending report and emails support. Does not hide content or ban anyone. " +
          "Ops mark the row dismissed or actioned after review.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["targetType", "targetId", "reason"],
                properties: {
                  targetType: { type: "string", enum: ["listing", "user", "conversation"] },
                  targetId: { type: "string", format: "uuid" },
                  reason: {
                    type: "string",
                    enum: ["spam", "scam", "inappropriate", "harassment", "prohibited_item", "other"],
                  },
                  details: { type: "string", maxLength: 1000 },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Duplicate report already queued" },
          "201": { description: "Report queued (pending)" },
          "400": { description: "Validation or self-report" },
          "403": { description: "Not a conversation participant" },
          "404": { description: "Target not found" },
        },
      },
    },
    // ── Offers ───────────────────────────────────────────────────────────────────
    "/api/offers": {
      post: {
        tags: ["Offers"], summary: "Create a swap offer",
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["listingId","offeredListingIds"], properties: { listingId: { type: "string", format: "uuid" }, swipeId: { type: "string", format: "uuid" }, offeredListingIds: { type: "array", items: { type: "string", format: "uuid" } }, sellerListingIds: { type: "array", items: { type: "string", format: "uuid" }, description: "Optional extras from the seller's closet; listingId is always included on the seller side." }, cashTopUpCents: { type: "integer" }, buyerNote: { type: "string" } } } } } },
        responses: { "201": { description: "Offer created", content: { "application/json": { schema: { $ref: "#/components/schemas/Offer" } } } } },
      },
    },
    "/api/offers/received": {
      get: {
        tags: ["Offers"], summary: "Received offers",
        parameters: [{ $ref: "#/components/parameters/limit" }, { name: "status", in: "query", schema: { type: "string" } }],
        responses: {
          "200": {
            description: "Paginated received offers",
            content: { "application/json": { schema: { type: "object", properties: { items: { type: "array", items: { $ref: "#/components/schemas/OfferListItem" } }, nextCursor: { type: "string", nullable: true } } } } },
          },
        },
      },
    },
    "/api/offers/sent": {
      get: {
        tags: ["Offers"], summary: "Sent offers",
        parameters: [{ $ref: "#/components/parameters/limit" }],
        responses: {
          "200": {
            description: "Paginated sent offers",
            content: { "application/json": { schema: { type: "object", properties: { items: { type: "array", items: { $ref: "#/components/schemas/OfferListItem" } }, nextCursor: { type: "string", nullable: true } } } } },
          },
        },
      },
    },
    "/api/offers/{offerId}": {
      get: { tags: ["Offers"], summary: "Offer detail", parameters: [{ name: "offerId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "200": { description: "Offer with counter-offer and conversation ID" }, "403": { description: "Forbidden" } } },
    },
    "/api/offers/{offerId}/conversation": {
      post: {
        tags: ["Offers"],
        summary: "Get-or-create conversation for an offer",
        description: "Returns the existing conversation for this offer, or creates one. Available for any offer status so either party can chat before accept.",
        parameters: [{ name: "offerId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": {
            description: "Existing conversation",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["conversationId"],
                  properties: { conversationId: { type: "string", format: "uuid" } },
                },
              },
            },
          },
          "201": {
            description: "Conversation created",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["conversationId"],
                  properties: { conversationId: { type: "string", format: "uuid" } },
                },
              },
            },
          },
          "403": { description: "Forbidden — caller is not a party to this offer" },
          "404": { description: "Offer not found" },
        },
      },
    },
    "/api/offers/{offerId}/accept": {
      post: {
        tags: ["Offers"], summary: "Accept offer → creates Trade",
        description: "Accepts the current pending round. Returns 409 if any listing in that round is not active (sold/deleted).",
        parameters: [{ name: "offerId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "Trade and conversation created" },
          "409": { description: "Not your turn, offer already closed, or a round item is no longer active." },
        },
      },
    },
    "/api/offers/{offerId}/deny": {
      post: { tags: ["Offers"], summary: "Deny offer", parameters: [{ name: "offerId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "204": { description: "Denied" } } },
    },
    "/api/offers/{offerId}/withdraw": {
      post: { tags: ["Offers"], summary: "Buyer withdraws offer", parameters: [{ name: "offerId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "204": { description: "Withdrawn" } } },
    },
    "/api/offers/{offerId}/counter": {
      post: {
        tags: ["Offers"], summary: "Seller creates counter-offer",
        parameters: [{ name: "offerId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["includedOfferItemIds"], properties: { includedOfferItemIds: { type: "array", items: { type: "string", format: "uuid" } }, cashRequestedCents: { type: "integer" }, sellerNote: { type: "string" } } } } } },
        responses: { "201": { description: "Counter-offer created", content: { "application/json": { schema: { $ref: "#/components/schemas/CounterOffer" } } } } },
      },
      get: { tags: ["Offers"], summary: "Get counter-offer detail", parameters: [{ name: "offerId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "200": { description: "Counter-offer" } } },
    },
    "/api/offers/{offerId}/counter/accept": {
      post: { tags: ["Offers"], summary: "Buyer accepts counter → creates Trade", parameters: [{ name: "offerId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "200": { description: "Trade created" } } },
    },
    "/api/offers/{offerId}/counter/deny": {
      post: { tags: ["Offers"], summary: "Buyer declines counter-offer", parameters: [{ name: "offerId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "204": { description: "Declined" } } },
    },
    "/api/cash-offers/quota": {
      get: {
        tags: ["Cash Offers"],
        summary: "Cash-only offer quota for the caller",
        description:
          "max = freeOffers + activeListingCount + bonusOffers. remaining = max - used. Used counts lifetime cash-only creates (no items, cash > 0).",
        responses: {
          "200": {
            description: "Quota snapshot",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    used: { type: "integer" },
                    max: { type: "integer" },
                    remaining: { type: "integer" },
                    activeListingCount: { type: "integer" },
                    freeOffers: { type: "integer" },
                    bonusOffers: { type: "integer" },
                  },
                },
              },
            },
          },
        },
      },
    },
    "/api/cash-offers": {
      post: {
        tags: ["Cash Offers"],
        summary: "Create a cash-only offer (no buyer items)",
        description:
          "Creates a normal offer/round with empty buyer items. Enforces cash-only quota. Item swaps stay on POST /api/offers.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["listingId", "cashTopUpCents"],
                properties: {
                  listingId: { type: "string", format: "uuid" },
                  cashTopUpCents: { type: "integer", minimum: 1 },
                  swipeId: { type: "string", format: "uuid" },
                  buyerNote: { type: "string", maxLength: 500 },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Cash-only offer created", content: { "application/json": { schema: { $ref: "#/components/schemas/Offer" } } } },
          "403": { description: "Quota exhausted (cash_only_quota)" },
        },
      },
    },
    "/api/cash-offers/{offerId}/counter": {
      post: {
        tags: ["Cash Offers"],
        summary: "Counter a cash-only offer with revised cash terms",
        description:
          "Buyer items stay empty. sellerListingIds defaults to the original target listing. Item counters stay on POST /api/offers/{offerId}/counter.",
        parameters: [{ name: "offerId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  buyerCashTopUpCents: { type: "integer", minimum: 0 },
                  sellerCashRequestedCents: { type: "integer", minimum: 0 },
                  sellerListingIds: { type: "array", items: { type: "string", format: "uuid" } },
                  note: { type: "string", maxLength: 500 },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Cash counter round created" },
          "409": { description: "Wrong turn or round cap" },
        },
      },
    },
    // ── Trades ───────────────────────────────────────────────────────────────────
    "/api/trades": {
      get: {
        tags: ["Trades"], summary: "List the caller's trades",
        description: "Returns all trades where the caller is either the buyer or seller, ordered newest first.",
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/limit" }],
        responses: {
          "200": {
            description: "Paginated trade list",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    items:      { type: "array", items: { $ref: "#/components/schemas/Trade" } },
                    nextCursor: { type: "string", nullable: true },
                  },
                },
              },
            },
          },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/api/trades/{tradeId}": {
      get: {
        tags: ["Trades"], summary: "Trade detail",
        description: "Returns the full trade including offer items and any submitted reviews. Caller must be a party to the trade.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "tradeId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "Trade", content: { "application/json": { schema: { $ref: "#/components/schemas/Trade" } } } },
          "403": { description: "Forbidden — caller is not a party to this trade" },
          "404": { description: "Trade not found" },
        },
      },
    },
    "/api/trades/{tradeId}/meetup": {
      patch: {
        tags: ["Trades"], summary: "Set meetup time and location",
        description: "Either party can set or update the meetup details while the trade is in `pending_meetup` status.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "tradeId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["meetupScheduledAt", "meetupLocation"],
                properties: {
                  meetupScheduledAt: { type: "string", format: "date-time" },
                  meetupLocation:    { type: "string", maxLength: 500 },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Updated trade", content: { "application/json": { schema: { $ref: "#/components/schemas/Trade" } } } },
          "400": { description: "Validation error" },
          "403": { description: "Forbidden — caller is not a party to this trade" },
          "404": { description: "Trade not found" },
        },
      },
    },
    "/api/trades/{tradeId}/complete": {
      post: {
        tags: ["Trades"], summary: "Mark trade completed",
        description: "Marks the trade as `completed` and opens a 7-day sealed review window (`reviewWindowClosesAt = now + 7 days`). Either party can call this. The other party receives a `trade_completed` push notification.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "tradeId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": {
            description: "Trade marked complete. Use `reviewWindowClosesAt` to drive the countdown UI.",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Trade" } } },
          },
          "403": { description: "Forbidden — caller is not a party to this trade" },
          "404": { description: "Trade not found" },
          "409": { description: "Trade is not in `pending_meetup` status" },
        },
      },
    },
    "/api/trades/{tradeId}/cancel": {
      post: {
        tags: ["Trades"], summary: "Cancel trade",
        description: "Marks a `pending_meetup` trade as `cancelled`. Either party can call this. Listings involved become eligible for discovery again. The other party receives a `trade_cancelled` notification.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "tradeId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": {
            description: "Trade cancelled",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Trade" } } },
          },
          "403": { description: "Forbidden — caller is not a party to this trade" },
          "404": { description: "Trade not found" },
          "409": { description: "Trade is not in `pending_meetup` status" },
        },
      },
    },
    "/api/trades/{tradeId}/review-status": {
      get: {
        tags: ["Trades"], summary: "Review window status",
        description: "Returns the sealed-review window state for a completed trade: whether the window is open, whether both parties have submitted, and the close timestamp.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "tradeId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "Review status", content: { "application/json": { schema: { $ref: "#/components/schemas/ReviewStatus" } } } },
          "403": { description: "Forbidden — not a party to this trade" },
          "404": { description: "Trade not found" },
          "409": { description: "Trade is not yet completed" },
        },
      },
    },
    "/api/trades/{tradeId}/reviews/mine": {
      get: {
        tags: ["Trades"], summary: "My review for this trade",
        description: "Returns the current user's own submitted review (always visible to the author, even while sealed).",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "tradeId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "The user's review", content: { "application/json": { schema: { $ref: "#/components/schemas/TradeReview" } } } },
          "403": { description: "Forbidden" },
          "404": { description: "Trade or review not found" },
        },
      },
    },
    "/api/trades/{tradeId}/reviews": {
      post: {
        tags: ["Trades"], summary: "Submit a review",
        description: "Submit a sealed review within the 7-day window. Reviews reveal when both parties submit or the window closes.",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: "tradeId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["rating"],
                properties: {
                  rating:  { type: "integer", minimum: 1, maximum: 5 },
                  comment: { type: "string", maxLength: 1000 },
                  tags:    { type: "array", items: { type: "string", maxLength: 50 }, maxItems: 10, description: "Quick-select tags, e.g. 'Fast reply', 'Great condition'." },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Review submitted (sealed until revealed)", content: { "application/json": { schema: { $ref: "#/components/schemas/TradeReview" } } } },
          "403": { description: "Forbidden — not a party to this trade" },
          "404": { description: "Trade not found" },
          "409": { description: "Already reviewed, trade not completed, or review window closed" },
        },
      },
    },
    // ── Conversations ────────────────────────────────────────────────────────────
    "/api/conversations": {
      get: { tags: ["Chat"], summary: "All conversations", parameters: [{ $ref: "#/components/parameters/limit" }, { $ref: "#/components/parameters/cursor" }], responses: { "200": { description: "Paginated conversations", content: { "application/json": { schema: { type: "object", properties: { items: { type: "array", items: { $ref: "#/components/schemas/Conversation" } }, nextCursor: { type: "string", nullable: true } } } } } } } },
      post: {
        tags: ["Chat"],
        summary: "Get or create a conversation with another user",
        description: "Used by profile Message. Reuses the latest existing thread with that user (offer or direct), or creates a direct conversation when none exists.",
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["otherUserId"], properties: { otherUserId: { type: "string", format: "uuid" } } } } } },
        responses: {
          "200": { description: "Existing conversation", content: { "application/json": { schema: { type: "object", properties: { conversationId: { type: "string", format: "uuid" } } } } } },
          "201": { description: "Direct conversation created", content: { "application/json": { schema: { type: "object", properties: { conversationId: { type: "string", format: "uuid" } } } } } },
          "400": { description: "Validation (including messaging yourself)" },
          "403": { description: "Blocked" },
          "404": { description: "Other user not found" },
        },
      },
    },
    "/api/conversations/{conversationId}/read": {
      patch: { tags: ["Chat"], summary: "Mark conversation read (clears unread badge)", parameters: [{ name: "conversationId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "204": { description: "Marked read" }, "403": { description: "Forbidden" }, "404": { description: "Not found" } } },
    },
    "/api/conversations/{conversationId}": {
      get: { tags: ["Chat"], summary: "Conversation detail", parameters: [{ name: "conversationId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "200": { description: "Conversation" } } },
    },
    "/api/conversations/{conversationId}/messages": {
      get: { tags: ["Chat"], summary: "Messages (cursor-paginated)", parameters: [{ name: "conversationId", in: "path", required: true, schema: { type: "string", format: "uuid" } }, { $ref: "#/components/parameters/limit" }, { $ref: "#/components/parameters/cursor" }], responses: { "200": { description: "Paginated messages" } } },
      post: {
        tags: ["Chat"], summary: "Send a message",
        description: "For type \"image\", body must be a public https URL obtained from POST /api/media/presign (then PUT the bytes to uploadUrl). Image messages are scanned with AWS Rekognition for explicit content when ENABLE_PROFANITY_FILTER is on.",
        parameters: [{ name: "conversationId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["body"], properties: { body: { type: "string", maxLength: 2000, description: "Text content, or a public https image URL when type is image" }, type: { type: "string", enum: ["text","image"], default: "text" } } } } } },
        responses: {
          "201": { description: "Message sent", content: { "application/json": { schema: { $ref: "#/components/schemas/Message" } } } },
          "400": { description: "Validation or moderation error (invalid image URL, profanity, or explicit image content)" },
        },
      },
    },
    "/api/conversations/{conversationId}/meetup-suggestions": {
      get: {
        tags: ["Chat"],
        summary: "Transit-stop meetup suggestions at the midpoint between buyer and seller",
        description: "Calculates the geographic midpoint between both users' saved locations and returns nearby transit stops from OpenStreetMap. Returns reason:\"location_unavailable\" if either user has no location on their profile, or reason:\"too_far\" when they are more than 100 km apart.",
        parameters: [{ name: "conversationId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "200": { description: "Suggestions (may be empty)", content: { "application/json": { schema: { $ref: "#/components/schemas/MeetupSuggestionsResponse" } } } },
          "403": { description: "Not a participant" },
          "404": { description: "Conversation not found" },
        },
      },
    },
    "/api/conversations/{conversationId}/meetup": {
      patch: {
        tags: ["Chat"],
        summary: "Set trade meetup location (by conversationId)",
        description: "Convenience endpoint — resolves the trade via the conversation and applies the meetup location. meetupScheduledAt defaults to now if omitted.",
        parameters: [{ name: "conversationId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        requestBody: {
          required: true,
          content: { "application/json": { schema: { type: "object", required: ["meetupLocation"], properties: { meetupLocation: { type: "string", maxLength: 500 }, meetupScheduledAt: { type: "string", format: "date-time" } } } } },
        },
        responses: {
          "200": { description: "Updated trade", content: { "application/json": { schema: { $ref: "#/components/schemas/Trade" } } } },
          "400": { description: "Validation error" },
          "403": { description: "Not a participant" },
          "404": { description: "Conversation not found" },
          "409": { description: "No trade linked to this conversation" },
        },
      },
    },
    // ── Inbox ────────────────────────────────────────────────────────────────────
    "/api/inbox/summary": {
      get: { tags: ["Chat"], summary: "Inbox badge counts", responses: { "200": { description: "Counts for the nav badge", content: { "application/json": { schema: { $ref: "#/components/schemas/InboxSummary" } } } } } },
    },
    // ── Ask (intent chat on Swipe) ────────────────────────────────────────────────
    "/api/ask": {
      post: {
        tags: ["Ask"],
        summary: "Classify a typed want/sell request and return ranked listings or a sell draft",
        description:
          "Auth required. Proxies to barter-ai intent + seek rank. Returns listing cards with matchReason " +
          "and optional sellDraft for create-listing prefill. Rate-limited (60/hour per user).",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["text"],
                properties: {
                  text: { type: "string", minLength: 1, maxLength: 500 },
                  threadId: { type: "string", format: "uuid" },
                  country: { type: "string", minLength: 2, maxLength: 2 },
                  prior: {
                    type: "object",
                    properties: {
                      intent: { type: "string", enum: ["seek", "sell", "both", "unclear"] },
                      query: { type: "string", nullable: true },
                      categorySlug: { type: "string", nullable: true },
                      constraints: { type: "object" },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Intent, message, listings, optional sellDraft" },
          "503": { description: "Ask / barter-ai unavailable" },
        },
      },
    },
    "/api/ask/events": {
      post: {
        tags: ["Ask"],
        summary: "Record Ask card select / dismiss / offer for taste learning",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["listingId", "kind"],
                properties: {
                  listingId: { type: "string", format: "uuid" },
                  kind: { type: "string", enum: ["selected", "dismissed", "offered"] },
                  threadId: { type: "string", format: "uuid" },
                },
              },
            },
          },
        },
        responses: { "201": { description: "Event stored" } },
      },
    },
    "/api/ask/wants": {
      get: {
        tags: ["Ask"],
        summary: "List active saved wants",
        responses: { "200": { description: "Active wants" } },
      },
      post: {
        tags: ["Ask"],
        summary: "Keep watching — save an active want for notify-on-publish",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["query"],
                properties: {
                  query: { type: "string", minLength: 1, maxLength: 120 },
                  categorySlug: { type: "string", nullable: true },
                  embedding: { type: "array", items: { type: "number" } },
                },
              },
            },
          },
        },
        responses: { "201": { description: "Want created" }, "200": { description: "Want refreshed" } },
      },
    },
    "/api/ask/wants/{wantId}": {
      delete: {
        tags: ["Ask"],
        summary: "Stop watching a want",
        parameters: [
          { name: "wantId", in: "path", required: true, schema: { type: "string", format: "uuid" } },
        ],
        responses: { "200": { description: "Want paused" } },
      },
    },
    // ── Notifications ────────────────────────────────────────────────────────────
    "/api/notifications": {
      get: { tags: ["Notifications"], summary: "Notification feed", parameters: [{ $ref: "#/components/parameters/limit" }, { name: "unreadOnly", in: "query", schema: { type: "boolean" } }], responses: { "200": { description: "Paginated notifications" } } },
    },
    "/api/notifications/{notificationId}/read": {
      patch: { tags: ["Notifications"], summary: "Mark one notification read", parameters: [{ name: "notificationId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "204": { description: "Marked read" } } },
    },
    "/api/notifications/read-all": {
      post: { tags: ["Notifications"], summary: "Mark all notifications read", responses: { "204": { description: "All marked read" } } },
    },
    // ── Search ───────────────────────────────────────────────────────────────────
    "/api/browse/home": {
      get: {
        tags: ["Browse"],
        summary: "Browse home payload",
        description: "Quota chip, up to 8 recommended cards, first 12 feed rows and 8 trending previews. Guests get no quota or recommendations.",
        security: [{}, { bearerAuth: [] }],
        parameters: [
          { name: "lat", in: "query", schema: { type: "number" } },
          { name: "lng", in: "query", schema: { type: "number" } },
          { name: "radius", in: "query", description: "Miles", schema: { type: "number", minimum: 0.5, maximum: 100 } },
        ],
        responses: {
          "200": { description: "OK", content: { "application/json": { schema: { $ref: "#/components/schemas/BrowseHome" } } } },
          "400": { description: "Invalid query or cursor" },
        },
      },
    },
    "/api/browse/feed": {
      get: {
        tags: ["Browse"],
        summary: "Browse catalog page",
        description: "Nearest first with lat/lng, otherwise newest first. Includes previously swiped listings.",
        security: [{}, { bearerAuth: [] }],
        parameters: [
          { name: "lat", in: "query", schema: { type: "number" } },
          { name: "lng", in: "query", schema: { type: "number" } },
          { name: "radius", in: "query", description: "Miles", schema: { type: "number", minimum: 0.5, maximum: 100 } },
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "giveaway", in: "query", schema: { type: "boolean" } },
          { name: "cursor", in: "query", schema: { type: "string" } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 40, default: 12 } },
        ],
        responses: {
          "200": { description: "OK", content: { "application/json": { schema: { $ref: "#/components/schemas/BrowsePage" } } } },
          "400": { description: "Invalid query or cursor" },
        },
      },
    },
    "/api/browse/recommended": {
      get: {
        tags: ["Browse"],
        summary: "Recommended listings page",
        description: "Active wants, strong taste, closet match, then nearby popular. Includes previously swiped listings.",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "lat", in: "query", schema: { type: "number" } },
          { name: "lng", in: "query", schema: { type: "number" } },
          { name: "radius", in: "query", description: "Miles", schema: { type: "number", minimum: 0.5, maximum: 100 } },
          { name: "cursor", in: "query", schema: { type: "string" } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 40, default: 20 } },
        ],
        responses: {
          "200": { description: "OK", content: { "application/json": { schema: { $ref: "#/components/schemas/BrowsePage" } } } },
          "400": { description: "Invalid query or cursor" },
        },
      },
    },
    "/api/search/listings": {
      get: {
        tags: ["Search"],
        summary: "Search active listings (paginated)",
        description:
          "Dedicated search module. Only status=active listings. Multi-token AND on title/description, optional geo radius, offset pagination. Optional seed_ids reserved for Phase 2 affinity (ignored today).",
        security: [],
        parameters: [
          { name: "q", in: "query", schema: { type: "string" }, description: "Search query (normalized; length < 2 ignored)" },
          { name: "lat", in: "query", schema: { type: "number" } },
          { name: "lng", in: "query", schema: { type: "number" } },
          { name: "radius", in: "query", schema: { type: "number", minimum: 1, maximum: 32 }, description: "Max distance miles (hard filter)" },
          { name: "condition", in: "query", schema: { type: "string" }, description: "CSV of like_new,great,good,fair,new" },
          { name: "category", in: "query", schema: { type: "string" }, description: "Category slug" },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: ["best_match", "nearest", "newest", "value_asc", "most_saved"],
            },
          },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } },
          { name: "seed_ids", in: "query", schema: { type: "string" }, description: "Phase 2: CSV of listing UUIDs (ignored in Phase 1)" },
          { name: "giveaway", in: "query", schema: { type: "boolean" }, description: "When true, only free giveaway listings" },
        ],
        responses: {
          "200": {
            description: "Search results",
            content: { "application/json": { schema: { $ref: "#/components/schemas/SearchListingsResponse" } } },
          },
          "400": { description: "Validation error" },
        },
      },
    },
    "/api/search/free": {
      get: {
        tags: ["Search"],
        summary: "Newest free giveaway listings",
        description:
          "Active free listings (is_giveaway) for the search idle Free items carousel. Newest first. Location is optional and does not hard-filter by radius.",
        security: [],
        parameters: [
          { name: "lat", in: "query", schema: { type: "number" } },
          { name: "lng", in: "query", schema: { type: "number" } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 40, default: 8 } },
        ],
        responses: {
          "200": {
            description: "Free listings",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/TrendingSearchListingsResponse" },
              },
            },
          },
        },
      },
    },
    "/api/search/trending": {
      get: {
        tags: ["Search"],
        summary: "Trending active listings",
        description:
          "Active listings ranked by engagement (right-swipe / save signal). Used by the search idle “Trending” product grid. Tap opens listing detail.",
        security: [],
        parameters: [
          { name: "lat", in: "query", schema: { type: "number" } },
          { name: "lng", in: "query", schema: { type: "number" } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 40, default: 8 } },
        ],
        responses: {
          "200": {
            description: "Trending listings",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/TrendingSearchListingsResponse" },
              },
            },
          },
        },
      },
    },
    "/api/search/followed": {
      get: {
        tags: ["Search"],
        summary: "Listings from people the caller follows",
        description: "Newest active listings from followed sellers. Not taste-ranked, so follows stay visible when recommendations prefer other matches.",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } },
        ],
        responses: {
          "200": { description: "Paginated listings, newest first." },
        },
      },
    },
    "/api/search/recommended": {
      get: {
        tags: ["Search"],
        summary: "Personalized recommended listings (paginated)",
        description:
          "Taste-ranked active listings for the signed-in viewer. Ranks a capped candidate pool, then slices by offset/limit.",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "lat", in: "query", schema: { type: "number" } },
          { name: "lng", in: "query", schema: { type: "number" } },
          { name: "radius", in: "query", schema: { type: "number", minimum: 1, maximum: 32 } },
          { name: "condition", in: "query", schema: { type: "string" } },
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } },
        ],
        responses: {
          "200": {
            description: "Recommended listings",
            content: { "application/json": { schema: { $ref: "#/components/schemas/SearchListingsResponse" } } },
          },
          "401": { description: "Missing or invalid bearer token" },
        },
      },
    },
    "/api/search/related": {
      get: {
        tags: ["Search"],
        summary: "Related listings for a seed item (paginated)",
        description:
          "See-all page for item-detail YOU MIGHT LIKE. Ranks a capped candidate pool around listingId.",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "listingId", in: "query", required: true, schema: { type: "string", format: "uuid" } },
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 20 } },
          { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } },
        ],
        responses: {
          "200": {
            description: "Related listings",
            content: { "application/json": { schema: { $ref: "#/components/schemas/SearchListingsResponse" } } },
          },
          "400": { description: "listingId missing or invalid" },
          "401": { description: "Missing or invalid bearer token" },
        },
      },
    },
    // ── Ads ──────────────────────────────────────────────────────────────────────
    "/api/ads/active": {
      get: {
        tags: ["Ads"],
        summary: "List active sponsored cards",
        description: "Curated house/sponsor cards interleaved into the swipe deck. Public: no auth required. Filters rows to active = true AND within any configured starts_at/ends_at window. Ordered by weight DESC.",
        security: [],
        responses: {
          "200": { description: "Active sponsored cards", content: { "application/json": { schema: { $ref: "#/components/schemas/SponsoredAdsResponse" } } } },
        },
      },
    },
    "/api/ads/{id}/click": {
      post: {
        tags: ["Ads"],
        summary: "Record a sponsored-ad CTA click",
        description: "Increments the ad's click_count when the user taps the CTA or right-swipes an ad card. Public: no auth required. Responds with 204 immediately; the DB write is fire-and-forget.",
        security: [],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "204": { description: "Click recorded (or ad id not found — still 204 after response is sent)" },
          "400": { description: "Invalid ad id" },
        },
      },
    },
    "/api/ads/{id}/impression": {
      post: {
        tags: ["Ads"],
        summary: "Record a sponsored-ad deck impression",
        description: "Increments the ad's impression_count when the ad card becomes the top card in the swipe deck. Public: no auth required. Responds with 204 immediately; the DB write is fire-and-forget.",
        security: [],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
        responses: {
          "204": { description: "Impression recorded" },
          "400": { description: "Invalid ad id" },
        },
      },
    },
  },
  tags: [
    { name: "Meta",          description: "Health and metadata" },
    { name: "Auth",          description: "Authentication and session management" },
    { name: "Users",         description: "User profiles" },
    { name: "Media",         description: "S3 presigned upload URLs for listing images" },
    { name: "Listings",      description: "Item listings, categories, and owner actions (edit / mark sold / delete)" },
    { name: "Giveaways",     description: "Free listings and interest accept/decline (separate from barter offers)" },
    { name: "Places",        description: "Selectable place suggestions for onboarding and create-listing" },
    { name: "Swipe",         description: "Swipe deck and streak" },
    { name: "Saved",         description: "Save-for-later listings (independent of swipes)" },
    { name: "Offers",        description: "Swap offers and counter-offers" },
    { name: "Cash Offers",   description: "Cash-only offers and quota (isolated from item swap APIs)" },
    { name: "Trades",        description: "Confirmed trades, meetup coordination, and sealed peer reviews (7-day reveal window)" },
    { name: "Chat",          description: "Real-time conversation and messages" },
    { name: "Notifications", description: "In-app notification feed" },
    { name: "Presence",      description: "App foreground/background heartbeats for activity-email gating" },
    { name: "Ads",           description: "Sponsored / house-ad cards for the swipe deck" },
    { name: "Browse",        description: "Browse home feed and recommendations" },
    { name: "Search",        description: "Dedicated listing search (microservice-ready module)" },
  ],
} as const;
