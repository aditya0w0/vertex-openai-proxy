# How to Increase Vertex AI API Quota (RPM)

If you are hitting `429 Too Many Requests` or slow speeds, you need to increase your Google Cloud Quota.

## 🚀 Steps to "Ungimp" Your Account

1.  **Open Google Cloud Console:**
    Go to: [**IAM & Admin > Quotas**](https://console.cloud.google.com/iam-admin/quotas)

2.  **Filter for Vertex AI:**
    In the "Filter" bar, type:
    `Service: Vertex AI API`

3.  **Find the "Requests Per Minute" (RPM) Metric:**
    Look for a row named:
    `Online prediction requests per base model per minute per region`
    *(Or search for `base_model` in the filter)*.

    > **Note:** There may be separate quotas for different regions (`us-central1`, `global`, etc.). Check the region your model uses (e.g., `us-central1` for Gemini Flash, `global` for Gemini Pro/DeepSeek).

4.  **Edit Quota:**
    - Click the **three dots (⋮)** on the right side of the row.
    - Select **Edit Quota**.
    - Enter your new limit (e.g., `1000`).
    - **Reason:** "Production traffic for coding agent automation."

5.  **Submit:**
    - Google usually approves small increases instantly or large ones within 24 hours.

## ⚡️ Quick Fix (Server-Side)
I have updated your proxy server (`server.js`) to **"Insane Mode"**:
- **Retries:** 10 (was 3)
- **Max Wait:** Up to 30 seconds
- **Strategy:** Aggressive Exponential Backoff

This acts as a buffer while you wait for Google to approve your quota.
