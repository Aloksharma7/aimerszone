<?php

namespace Tests\Feature;

use App\Enums\RoleKey;
use App\Models\ClassSession;
use App\Services\AdminAttentionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\BuildsLmsFixtures;
use Tests\TestCase;

/**
 * Regression: archiving a batch (BatchController::destroy(), a soft delete)
 * deliberately leaves its class sessions and attendance history untouched —
 * "Payment and attendance history are unaffected" is the message shown for
 * it. But the dashboard's "attendance register pending" count never checked
 * whether a session's batch was still active, so an unfinalized session on
 * an archived batch kept nagging forever. It was also unreachable: the
 * teacher-facing attendance list only shows batches a teacher currently
 * teaches, which already excludes archived ones — so there was no click
 * path back to actually resolve it.
 */
class AdminAttentionArchivedBatchTest extends TestCase
{
    use BuildsLmsFixtures, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedPlatform();
    }

    protected function unfinalizedPastSession(): ClassSession
    {
        $batch = $this->makeBatch($this->makeCourse());
        $teacher = $this->makeUser(RoleKey::Teacher);
        $batch->teachers()->attach($teacher->getKey(), ['is_lead' => true]);

        return ClassSession::create([
            'batch_id' => $batch->getKey(),
            'teacher_id' => $teacher->getKey(),
            'topic' => 'Past class',
            'status' => 'completed',
            'starts_at' => now()->subHours(3),
            'ends_at' => now()->subHours(2),
        ]);
    }

    public function test_an_unfinalized_session_on_an_active_batch_raises_the_dashboard_item(): void
    {
        $this->unfinalizedPastSession();

        $items = app(AdminAttentionService::class)->items();

        $this->assertNotNull(collect($items)->firstWhere('id', 'attendance-pending'));
    }

    public function test_archiving_the_batch_clears_the_dashboard_item(): void
    {
        $session = $this->unfinalizedPastSession();
        $session->batch->delete();

        $items = app(AdminAttentionService::class)->items();

        $this->assertNull(collect($items)->firstWhere('id', 'attendance-pending'));
    }
}
