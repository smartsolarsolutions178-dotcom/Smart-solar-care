import { desc } from 'drizzle-orm';
import { db } from './index.ts';
import { customerReviews } from './schema.ts';

export interface CreateCustomerReviewInput {
  customerName: string;
  location: string;
  plantSizeKw: number;
  packageUsed: string;
  rating: number;
  outcomeMetric: string | null;
  quote: string;
}

export async function listCustomerReviews() {
  try {
    return await db
      .select({
        id: customerReviews.id,
        customerName: customerReviews.customerName,
        location: customerReviews.location,
        plantSizeKw: customerReviews.plantSizeKw,
        packageUsed: customerReviews.packageUsed,
        rating: customerReviews.rating,
        outcomeMetric: customerReviews.outcomeMetric,
        quote: customerReviews.quote,
        createdAt: customerReviews.createdAt,
      })
      .from(customerReviews)
      .orderBy(desc(customerReviews.createdAt))
      .limit(50);
  } catch (error) {
    console.error('Database query failed in listCustomerReviews:', error);
    throw new Error('Failed to load customer reviews.', { cause: error });
  }
}

export async function createCustomerReview(input: CreateCustomerReviewInput) {
  try {
    const inserted = await db
      .insert(customerReviews)
      .values({
        customerName: input.customerName,
        location: input.location,
        plantSizeKw: input.plantSizeKw,
        packageUsed: input.packageUsed,
        rating: input.rating,
        outcomeMetric: input.outcomeMetric,
        quote: input.quote,
      })
      .returning({
        id: customerReviews.id,
        customerName: customerReviews.customerName,
        location: customerReviews.location,
        plantSizeKw: customerReviews.plantSizeKw,
        packageUsed: customerReviews.packageUsed,
        rating: customerReviews.rating,
        outcomeMetric: customerReviews.outcomeMetric,
        quote: customerReviews.quote,
        createdAt: customerReviews.createdAt,
      });

    return inserted[0];
  } catch (error) {
    console.error('Database insert failed in createCustomerReview:', error);
    throw new Error('Failed to save customer review.', { cause: error });
  }
}
