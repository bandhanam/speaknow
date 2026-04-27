package com.aicommunicator

import android.app.Application
import com.aicommunicator.di.AppContainer

class AiCommunicatorApp : Application() {

    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
    }
}
