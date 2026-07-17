import { Body, Controller, Post } from '@nestjs/common';
import { ReviewService } from './review.service';

@Controller('api/review')
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Post()
  invoke(
    @Body() body: { project_id?: string; persona_id?: string; work?: string },
  ) {
    return this.reviewService.stub(body);
  }
}
